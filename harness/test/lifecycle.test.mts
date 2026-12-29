// The contract-driven lifecycle (SB-0127): statuses are authorized by accepted, cited, approved decisions over
// the current contract digest, and by recorded green verification — not by stories, design realizations,
// audits or documentation. R1 enforces it; these tests cover the plan's core cases.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runChecks } from '../checks/run.mjs';
import { fixture, must, readJson, writeJson } from './helpers.mjs';
import { CODE_FILE, PROBE, PROBE_ID, SPEC_FILE, writeGreen, writeProbe } from './lifecycle-helpers.mjs';
import { verifyLifecycle, decisionLog, lifecycleDigest } from '../lib/lifecycle-decisions.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';
import type { HarnessConfigJson } from '../../generated/types/harness-config.js';
import type { CheckOutcome } from '../checks/types.mjs';

const R1 = async (dir: string, ids: string[] = ['R1']): Promise<CheckOutcome> => must((await runChecks(dir, { only: ids })).results.find((x) => x.id === 'R1'), 'the R1 result');
const msgs = (r: CheckOutcome): string => r.errors.map((e) => e.msg).join('\n');
const warningsOf = (r: CheckOutcome): string => r.warnings.map((w) => w.msg).join('\n');

const mkdirSpec = async (dir: string, contract: object): Promise<void> => {
  await mkdir(join(dir, 'spec/components/probe'), { recursive: true });
  await writeFile(join(dir, 'spec/components/probe/contract.json'), JSON.stringify(contract));
};

const editConfig = async (dir: string, fn: (j: HarnessConfigJson) => unknown): Promise<void> => {
  const j = await readJson<HarnessConfigJson>(dir, 'harness.config.json');
  fn(j);
  await writeJson(dir, 'harness.config.json', j);
};

test('lifecycle: draft and wip need only a valid contract', async () => {
  for (const status of ['draft', 'wip'] as const) {
    const dir = await fixture(['spec', 'brand.config.json', 'harness.config.json', 'generated']);
    await writeJson(dir, 'spec/registry.json', { $schema: './schemas/registry.schema.json', components: [{ name: 'Probe', tier: 1, status, tag: 'sb-probe' }] });
    await mkdirSpec(dir, { ...PROBE, status, tokens: {} });
    assert.equal(msgs(await R1(dir)), '', `${status} passes with a contract only`);
    await rm(dir, { recursive: true });
  }
});

test('lifecycle: beta and stable pass with code, green evidence and an accepted decision — no design, stories, docs or audits', async () => {
  const dir = await fixture();
  const beta = await writeProbe(dir, { status: 'beta' });
  await writeGreen(dir, beta);
  assert.deepEqual((await runChecks(dir, { only: ['R1', 'X1', 'C1', 'C3'] })).results.filter((r) => r.errors.length).map((r) => r.id), [], 'beta passes');
  await rm(dir, { recursive: true });
  const dir2 = await fixture();
  const stable = await writeProbe(dir2, { status: 'stable', coverage: ['renders', 'variant'] });
  await writeGreen(dir2, stable);
  assert.deepEqual((await runChecks(dir2, { only: ['R1', 'X1', 'C1', 'C3'] })).results.filter((r) => r.errors.length).map((r) => r.id), [], 'stable passes');
  await rm(dir2, { recursive: true });
});

test('lifecycle: missing code, a stale or missing green verification blocks beta', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await writeGreen(dir, contract);
  await rm(join(dir, CODE_FILE));
  let r = await R1(dir, ['C3', 'R1']);
  assert.match(msgs(r), /missing src\/components\/probe\/Probe\.ts/);
  assert.doesNotMatch(msgs(r), /stories|design|audit/);
  await writeFile(join(dir, CODE_FILE), '// rebuilt\n');
  r = await R1(dir);
  assert.match(msgs(r), /green evidence is stale/, 'an implementation change stales the evidence');
  await writeGreen(dir, contract);
  assert.equal(msgs(await R1(dir)), '', 'fresh evidence passes again');
  await writeGreen(dir, contract, { stale: true });
  assert.match(msgs(await R1(dir)), /stale/);
  await rm(join(dir, 'spec/components/probe/evidence.json'));
  assert.match(msgs(await R1(dir)), /no recorded green verification/);
  await writeGreen(dir, contract);
  const noSpec = { ...contract, realizations: { web: { status: 'complete', files: [CODE_FILE] } } } as ComponentContract;
  await writeFile(join(dir, 'spec/components/probe/contract.json'), JSON.stringify(noSpec, null, 2));
  assert.match(msgs(await R1(dir)), /no behavior spec declared/);
  await rm(dir, { recursive: true });
});

test('lifecycle: stable coverage must be matched by recorded passing tests', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'stable', coverage: ['renders', 'variant', 'keyboard'] });
  await writeGreen(dir, contract);
  assert.match(msgs(await R1(dir)), /coverage with no passing test: keyboard/);
  await writeGreen(dir, contract, { passing: ['renders a native button named by its label', 'variant and size reflect', 'keyboard moves selection'] });
  assert.equal(msgs(await R1(dir)), '', 'a passing test covering the entry settles it');
  await rm(dir, { recursive: true });
});

test('lifecycle: proposed, unapproved, uncited, duplicated-current, superseded, wrong-target and stale-digest decisions cannot authorize', async () => {
  const base = async (options: Parameters<typeof writeProbe>[1]) => {
    const dir = await fixture();
    const contract = await writeProbe(dir, { status: 'beta', ...options });
    await writeGreen(dir, contract, { id: options?.id ?? PROBE_ID });
    return dir;
  };
  const fail = async (dir: string, pattern: RegExp): Promise<void> => {
    const r = await R1(dir, ['X1', 'R1']);
    assert.match(msgs(r), pattern);
    await rm(dir, { recursive: true });
  };
  await fail(await base({ proposal: true }), /is proposed, not accepted/);
  await fail(await base({ approvedBy: null }), /names no person \(Approved-by\)/);
  await fail(await base({ cite: false }), /is not cited in the contract/);
  await fail(await base({ target: 'stable' }), /targets "stable", not "beta"/);
  const dirSolo = await fixture();
  await writeProbe(dirSolo, { status: 'beta', id: 'SB-0778', supersededBy: 'SB-0779' });
  await fail(dirSolo, /every lifecycle decision for Probe is superseded/);
  const dirTwo = await fixture();
  const c1 = await writeProbe(dirTwo, { status: 'beta', id: 'SB-0778' });
  await writeGreen(dirTwo, c1, { id: 'SB-0778' });
  await writeProbe(dirTwo, { status: 'beta', id: 'SB-0779' });
  assert.match(msgs(await R1(dirTwo, ['X1', 'R1'])), /2 current lifecycle decisions govern Probe/);
  await rm(dirTwo, { recursive: true });
  const dirStale = await fixture();
  await writeProbe(dirStale, { status: 'beta' });
  await writeJson(dirStale, 'spec/components/probe/contract.json', { ...PROBE, status: 'beta', props: { tone: { type: 'variant', values: ['a', 'b'], note: 'Tone.' } }, decisions: [PROBE_ID], realizations: { web: { status: 'complete', files: [CODE_FILE], spec: SPEC_FILE } } });
  assert.match(msgs(await R1(dirStale, ['R1'])), /stale Contract-digest/, 'a semantic contract change needs renewed acceptance');
  await rm(dirStale, { recursive: true });
});

test('lifecycle: an implementation-only change stales the evidence but not the decision', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await writeGreen(dir, contract);
  const before = await readFile(join(dir, CODE_FILE), 'utf8');
  await writeFile(join(dir, CODE_FILE), before + '\n// tweak\n');
  const entries = decisionLog(dir);
  assert.equal(verifyLifecycle(entries, { component: 'Probe', status: 'beta', contract, needApproval: true }).ok, true, 'the decision still authorizes: the code is not part of its digest');
  assert.match(msgs(await R1(dir)), /green evidence is stale/, 'but the verification must be recorded again');
  // A realization-only contract change is outside the digest; a semantic change is not.
  const realizationOnly = { ...contract, realizations: { web: { status: 'complete', files: [CODE_FILE], spec: SPEC_FILE, coverage: ['renders'] } } } as ComponentContract;
  await writeFile(join(dir, 'spec/components/probe/contract.json'), JSON.stringify(realizationOnly, null, 2));
  assert.equal(verifyLifecycle(decisionLog(dir), { component: 'Probe', status: 'beta', contract: realizationOnly, needApproval: true }).ok, true, 'realization metadata is outside the digest');
  assert.equal(lifecycleDigest(realizationOnly, entries, PROBE_ID), lifecycleDigest(contract, entries, PROBE_ID));
  const examplesOnly = { ...contract, examples: [{ slot: 'Preview' }] } as ComponentContract;
  assert.equal(lifecycleDigest(examplesOnly, entries, PROBE_ID), lifecycleDigest(contract, entries, PROBE_ID), 'preview examples are outside the digest');
  await rm(dir, { recursive: true });
});

test('lifecycle: deprecation and demotion need only an accepted decision', async () => {
  const dir = await fixture();
  await writeProbe(dir, { status: 'deprecated', target: 'deprecated', id: 'SB-0776', supersededBy: 'SB-0778' });
  await writeProbe(dir, { status: 'deprecated', target: 'beta', id: 'SB-0778', supersede: 'SB-0776' });
  await writeProbe(dir, { status: 'deprecated', target: 'deprecated', id: 'SB-0779', supersede: 'SB-0778', approvedBy: null });
  const r = await R1(dir, ['X1', 'R1']);
  assert.equal(msgs(r), '', 'deprecated with an accepted decision and no outputs passes');
  await rm(dir, { recursive: true });
  const dir2 = await fixture();
  await writeProbe(dir2, { status: 'beta', id: 'SB-0778', target: 'stable' });
  await writeProbe(dir2, { status: 'beta', id: 'SB-0779', target: 'beta', supersede: 'SB-0778' });
  assert.equal(msgs(await R1(dir2, ['X1', 'R1'])), '', 'a demotion needs no outputs either');
  await rm(dir2, { recursive: true });
});

test('lifecycle: a design out-of-scope mark parses but authorizes nothing; a missing decision is a pre-migration warning', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, {
    status: 'stable', coverage: ['renders', 'variant'],
    realizations: { web: { status: 'complete', files: [CODE_FILE], spec: SPEC_FILE, coverage: ['renders', 'variant'] }, design: { status: 'out-of-scope' } },
  });
  await writeGreen(dir, contract);
  assert.equal(msgs(await R1(dir)), '', 'the deprecated mark is ignored, not an authorization');
  await rm(dir, { recursive: true });
  const dir2 = await fixture();
  await writeProbe(dir2, { status: 'stable', decision: false });
  const r = await R1(dir2);
  assert.deepEqual(r.errors, [], 'with no lifecycle decision at all, R1 warns during migration');
  assert.match(warningsOf(r), /no lifecycle decision yet/);
  await editConfig(dir2, (j) => { j.lifecycle = { requireDecisions: true }; });
  assert.match(msgs(await R1(dir2)), /no lifecycle decision for Probe/, 'lifecycle.requireDecisions turns the warning into an error');
  await rm(dir2, { recursive: true });
});
