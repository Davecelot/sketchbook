// The promote and migrate commands (SB-0127): statuses move through accepted decisions, registered with the
// same preflight R1 enforces, or through proposed decisions a person still has to accept. These tests cover
// the plan's command cases: single and batch promotion with atomic writes, every missing preflight piece,
// --propose, superseding re-promotion, decision-only deprecation and demotion, and the migration flow.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fixture, readJson, writeJson } from './helpers.mjs';
import { CODE_FILE, PROBE, SPEC_FILE, writeGreen, writeProbe } from './lifecycle-helpers.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';
import type { ComponentRegistry } from '../../generated/types/registry.js';
import type { HarnessConfigJson } from '../../generated/types/harness-config.js';
import type { CommandResult } from '../cli/types.mjs';

const DECISIONS = 'spec/decisions/DECISIONS.md';
const REGISTRY = 'spec/registry.json';

type CommandModule = { default: { name: string; run(ctx: { root: string; args: string[]; options: Record<string, unknown>; json: boolean; dryRun: boolean; out: (line?: string) => void }): Promise<CommandResult> } };

const runCommand = async (dir: string, name: 'promote' | 'migrate', args: string[], options: Record<string, unknown> = {}, dryRun = false): Promise<CommandResult> => {
  const mod = (await import(`../cli/commands/${name}.mjs`)) as CommandModule;
  const lines: string[] = [];
  const r = await mod.default.run({ root: dir, args, options, json: true, dryRun, out: (line = '') => lines.push(line) });
  (r as CommandResult & { lines: string[] }).lines = lines;
  return r;
};
const out = (r: CommandResult): string => (r as CommandResult & { lines: string[] }).lines.join('\n');
const errText = (r: CommandResult): string => (r.errors ?? []).map((e) => `${e.msg}`).join('\n');

const probeEntry = async (dir: string): Promise<ComponentRegistry['components'][number] | undefined> => {
  const registry = await readJson<ComponentRegistry>(dir, REGISTRY);
  return registry.components.find((c) => c.name === 'Probe');
};

// A probe at wip with code, spec and current green evidence but no lifecycle decision yet: the promote input.
const wipProbe = async (): Promise<{ dir: string; contract: ComponentContract }> => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'wip', decision: false });
  await writeGreen(dir, contract);
  return { dir, contract };
};

const accepted = (text: string, id: string): string | null => {
  const entry = text.split(/\n(?=### SB-\d{4} )/).find((e) => e.startsWith(`### ${id} `));
  return entry ? (/^\*\*Status:\*\* (.+)$/m.exec(entry)?.[1] ?? null) : null;
};
const entryOf = (text: string, id: string): string => text.split(/\n(?=### SB-\d{4} )/).find((e) => e.startsWith(`### ${id} `)) ?? '';
const newId = (log: string, title: string): string => {
  const id = new RegExp(`### (SB-\\d{4}) · \\d{4}-\\d{2}-\\d{2} · ${title}`).exec(log)?.[1];
  if (!id) throw new Error(`no decision titled "${title}" in the log`);
  return id;
};

test('promote: one accepted decision, a citation, and both statuses move together', async () => {
  const { dir, contract } = await wipProbe();
  const before = await readFile(join(dir, DECISIONS), 'utf8');
  const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana Diaz' });
  assert.equal(r.exitCode, undefined, out(r));
  assert.equal(errText(r), '');
  const log = await readFile(join(dir, DECISIONS), 'utf8');
  const id = newId(log, 'Promote Probe to beta');
  const entry = entryOf(log, id);
  assert.equal(accepted(log, id), 'accepted');
  assert.match(entry, /\*\*Component:\*\* Probe/);
  assert.match(entry, /\*\*Target-status:\*\* beta/);
  assert.match(entry, /\*\*Approved-by:\*\* Ana Diaz/);
  assert.match(entry, /\*\*Contract-digest:\*\* sha256:/);
  const after = await readJson<ComponentContract>(dir, 'spec/components/probe/contract.json');
  assert.equal(after.status, 'beta');
  assert.deepEqual(after.decisions, [id]);
  assert.equal((await probeEntry(dir))!.status, 'beta');
  assert.notEqual(log, before, 'the decision log changed');
  assert.equal(accepted(before, id), null);
  await rm(dir, { recursive: true });
  void contract;
});

test('promote: a batch stops on the first failed preflight and writes nothing', async () => {
  const { dir } = await wipProbe();
  await writeJson(dir, REGISTRY, { $schema: './schemas/registry.schema.json', components: [...(await readJson<ComponentRegistry>(dir, REGISTRY)).components, { name: 'Probe Two', tier: 1, status: 'wip', tag: 'sb-probe-two' }] });
  const logBefore = await readFile(join(dir, DECISIONS), 'utf8');
  const contractBefore = await readFile(join(dir, 'spec/components/probe/contract.json'), 'utf8');
  const r = await runCommand(dir, 'promote', ['probe', 'probe-two'], { to: 'beta', by: 'Ana Diaz' });
  assert.equal(r.exitCode, 1);
  assert.match(errText(r), /Probe Two: no contract/);
  assert.equal(await readFile(join(dir, DECISIONS), 'utf8'), logBefore, 'no decision was written');
  assert.equal(await readFile(join(dir, 'spec/components/probe/contract.json'), 'utf8'), contractBefore);
  assert.equal((await probeEntry(dir))!.status, 'wip');
  await rm(dir, { recursive: true });
});

test('promote: the preflight names each missing piece', async () => {
  // No approver.
  {
    const { dir } = await wipProbe();
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta' });
    assert.equal(r.exitCode, 1);
    assert.match(errText(r), /needs the approving person/);
    await rm(dir, { recursive: true });
  }
  // Missing implementation file.
  {
    const { dir } = await wipProbe();
    await rm(join(dir, CODE_FILE));
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana' });
    assert.equal(r.exitCode, 1);
    assert.match(errText(r), /missing implementation file/);
    assert.equal((await probeEntry(dir))!.status, 'wip', 'nothing moved');
    await rm(dir, { recursive: true });
  }
  // No behavior spec declared.
  {
    const dir = await fixture();
    const contract = await writeProbe(dir, { status: 'wip', decision: false, realizations: { web: { status: 'complete', files: [CODE_FILE] } } });
    await writeGreen(dir, contract);
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana' });
    assert.equal(r.exitCode, 1);
    assert.match(errText(r), /no behavior spec declared/);
    await rm(dir, { recursive: true });
  }
  // No green run at all.
  {
    const dir = await fixture();
    await writeProbe(dir, { status: 'wip', decision: false });
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana' });
    assert.equal(r.exitCode, 1);
    assert.match(errText(r), /no recorded green verification/);
    await rm(dir, { recursive: true });
  }
  // A stale green run (the code changed after it).
  {
    const { dir } = await wipProbe();
    await rm(join(dir, 'spec/components/probe/evidence.json'));
    const contract = await readJson<ComponentContract>(dir, 'spec/components/probe/contract.json');
    await writeGreen(dir, contract, { stale: true });
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana' });
    assert.equal(r.exitCode, 1);
    assert.match(errText(r), /green verification is stale/);
    await rm(dir, { recursive: true });
  }
  // Stable without declared coverage, and coverage no passing test matches.
  {
    const dir = await fixture();
    const contract = await writeProbe(dir, { status: 'beta', decision: false });
    await writeGreen(dir, contract);
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'stable', by: 'Ana' });
    assert.match(errText(r), /no coverage declared for stable/);
    await rm(dir, { recursive: true });
  }
  {
    const dir = await fixture();
    const contract = await writeProbe(dir, { status: 'beta', decision: false, coverage: ['renders', 'keyboard'] });
    await writeGreen(dir, contract);
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'stable', by: 'Ana' });
    assert.match(errText(r), /coverage with no passing test: keyboard/);
    await rm(dir, { recursive: true });
  }
  // planned -> draft needs no decision: promote refuses.
  {
    const dir = await fixture();
    await writeProbe(dir, { status: 'draft', decision: false });
    const r = await runCommand(dir, 'promote', ['probe'], { to: 'wip' });
    assert.equal(r.exitCode, 1);
    assert.match(errText(r), /draft -> wip needs none/);
    await rm(dir, { recursive: true });
  }
});

test('promote --propose: a proposed decision and a citation, no status moves', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'wip', decision: false });
  const registryBefore = await readJson<ComponentRegistry>(dir, REGISTRY);
  const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', propose: true });
  assert.equal(r.exitCode, undefined, out(r));
  const log = await readFile(join(dir, DECISIONS), 'utf8');
  const id = newId(log, 'Promote Probe to beta');
  const entry = entryOf(log, id);
  assert.equal(accepted(log, id), 'proposed');
  assert.match(entry, /\*\*Target-status:\*\* beta/);
  assert.doesNotMatch(entry, /Approved-by/, 'no approver is fabricated');
  const after = await readJson<ComponentContract>(dir, 'spec/components/probe/contract.json');
  assert.equal(after.status, 'wip');
  assert.deepEqual(after.decisions, [id]);
  assert.deepEqual((await readJson<ComponentRegistry>(dir, REGISTRY)).components, registryBefore.components, 'the registry did not move');
  void contract;
  await rm(dir, { recursive: true });
});

test('promote: re-promotion supersedes the previous decision, and R1 still passes', async () => {
  const dir = await fixture();
  const first = await writeProbe(dir, { status: 'wip', decision: false });
  await writeGreen(dir, first);
  await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana' });
  const { decisionLog } = await import('../lib/lifecycle-decisions.mjs');
  const entries = decisionLog(dir);
  const contract = await readJson<ComponentContract>(dir, 'spec/components/probe/contract.json');
  const covered = { ...contract, realizations: { ...contract.realizations, web: { ...contract.realizations!.web, coverage: ['renders', 'variant'] } } } as ComponentContract;
  await writeJson(dir, 'spec/components/probe/contract.json', covered);
  await writeGreen(dir, covered, { entries });
  const r = await runCommand(dir, 'promote', ['probe'], { to: 'stable', by: 'Ana' });
  assert.equal(r.exitCode, undefined, out(r));
  const log = await readFile(join(dir, DECISIONS), 'utf8');
  const ids = [...log.matchAll(/### (SB-\d{4}) · \d{4}-\d{2}-\d{2} · (?:Promote|Deprecate|Demote) Probe/g)].map((m) => m[1]);
  assert.equal(ids.length, 2);
  // Log order is newest first: ids[0] is the stable decision, ids[1] the beta one it supersedes.
  // A batch of two: the first promotion succeeds, so ids[0] is the newest (stable) decision.
  const stableId = newId(log, 'Promote Probe to stable');
  assert.match(entryOf(log, stableId), new RegExp(`\\*\\*Supersedes:\\*\\* ${ids[1]}`));
  assert.equal((await probeEntry(dir))!.status, 'stable');
  const { runChecks } = await import('../checks/run.mjs');
  const report = await runChecks(dir, { only: ['R1', 'X1'] });
  assert.deepEqual(report.results.filter((x) => x.errors.length).map((x) => x.id), []);
  await rm(dir, { recursive: true });
});

test('promote: deprecation and demotion record a decision only', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await writeGreen(dir, contract);
  const r = await runCommand(dir, 'promote', ['probe'], { to: 'deprecated' });
  assert.equal(r.exitCode, undefined, out(r));
  const log = await readFile(join(dir, DECISIONS), 'utf8');
  const id = newId(log, 'Deprecate Probe');
  const entry = entryOf(log, id);
  assert.ok(id);
  assert.equal(accepted(log, id), 'accepted');
  assert.doesNotMatch(entry, /Approved-by/, 'deprecation names no approver');
  assert.equal((await probeEntry(dir))!.status, 'deprecated');
  // A demotion moves down with a superseding decision and no output requirements.
  const r2 = await runCommand(dir, 'promote', ['probe'], { to: 'draft', by: 'Ana' });
  assert.equal(r2.exitCode, undefined, out(r2));
  assert.equal((await probeEntry(dir))!.status, 'draft');
  const { runChecks } = await import('../checks/run.mjs');
  assert.deepEqual((await runChecks(dir, { only: ['R1', 'X1'] })).results.filter((x) => x.errors.length).map((x) => x.id), []);
  await rm(dir, { recursive: true });
});

test('migrate lifecycle-decisions: proposals, not approvals, and idempotent', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta', decision: false });
  await writeGreen(dir, contract);
  const r = await runCommand(dir, 'migrate', ['lifecycle-decisions']);
  assert.equal(r.exitCode, undefined, out(r));
  const log = await readFile(join(dir, DECISIONS), 'utf8');
  const id = newId(log, 'Migrate Probe: a lifecycle decision for beta');
  const entry = entryOf(log, id);
  assert.equal(accepted(log, id), 'proposed');
  assert.doesNotMatch(entry, /\*\*Approved-by:\*\*/);
  // The text must stay true once a person sets Status to accepted (SB-0169).
  assert.doesNotMatch(entry, /proposes that status|after a person accepts|set Status to accepted/);
  assert.match(entry, /once it is accepted/);
  const after = await readJson<ComponentContract>(dir, 'spec/components/probe/contract.json');
  assert.equal(after.status, 'beta', 'no status moved');
  assert.deepEqual(after.decisions, [id]);
  // Re-running is a no-op for the migrated component.
  const countBefore = (log.match(/### SB-\d{4}/g) ?? []).length;
  const r2 = await runCommand(dir, 'migrate', ['lifecycle-decisions']);
  assert.equal(r2.exitCode, undefined, out(r2));
  assert.match(out(r2), /a lifecycle decision already governs it/);
  assert.equal(((await readFile(join(dir, DECISIONS), 'utf8')).match(/### SB-\d{4}/g) ?? []).length, countBefore);
  await rm(dir, { recursive: true });
});

test('migrate lifecycle-decisions: reports missing or stale verification and legacy usage', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta', decision: false });
  await writeGreen(dir, contract, { stale: true });
  await writeJson(dir, REGISTRY, { $schema: './schemas/registry.schema.json', components: [...(await readJson<ComponentRegistry>(dir, REGISTRY)).components, { name: 'Probe Two', tier: 1, status: 'code-only', tag: 'sb-probe-two' }] });
  await mkdir(join(dir, 'spec/components/probe-two'), { recursive: true });
  await writeJson(dir, 'spec/components/probe-two/contract.json', { ...PROBE, component: 'Probe Two', tag: 'sb-probe-two', status: 'code-only', decisions: [], realizations: { web: { status: 'complete', files: [CODE_FILE], spec: SPEC_FILE } } });
  const r = await runCommand(dir, 'migrate', ['lifecycle-decisions']);
  assert.equal(r.exitCode, undefined, out(r));
  assert.match(out(r), /no current green verification for this component/);
  assert.match(out(r), /code-only is a legacy status/);
  assert.match(out(r), /Run sketchbook evidence green probe/);
  await rm(dir, { recursive: true });
});

test('migrate lifecycle-decisions: --enable turns the warning into an error once every component has a decision', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta', decision: false });
  await writeGreen(dir, contract);
  // On a dry run nothing is proposed, so warnings remain and the switch stays off.
  const r = await runCommand(dir, 'migrate', ['lifecycle-decisions'], { enable: true }, true);
  assert.equal(r.exitCode, 1, out(r));
  assert.match(errText(r), /lifecycle.requireDecisions was not enabled/);
  let config = await readJson<HarnessConfigJson>(dir, 'harness.config.json');
  assert.notEqual(config.lifecycle?.requireDecisions, true);
  // After the proposals are recorded, the switch flips.
  await runCommand(dir, 'migrate', ['lifecycle-decisions']);
  const r2 = await runCommand(dir, 'migrate', ['lifecycle-decisions'], { enable: true });
  assert.equal(r2.exitCode, undefined, out(r2));
  config = await readJson<HarnessConfigJson>(dir, 'harness.config.json');
  assert.equal(config.lifecycle?.requireDecisions, true);
  await rm(dir, { recursive: true });
});

test('promote: --dry-run writes nothing and reports what would change', async () => {
  const { dir } = await wipProbe();
  const logBefore = await readFile(join(dir, DECISIONS), 'utf8');
  const r = await runCommand(dir, 'promote', ['probe'], { to: 'beta', by: 'Ana' }, true);
  assert.equal(r.exitCode, undefined);
  assert.match(out(r), /Would record the accepted decision/);
  assert.equal(await readFile(join(dir, DECISIONS), 'utf8'), logBefore);
  assert.equal((await probeEntry(dir))!.status, 'wip');
  assert.ok(!existsSync(join(dir, 'spec/components/probe/design')), 'no design output is created');
  await rm(dir, { recursive: true });
});
