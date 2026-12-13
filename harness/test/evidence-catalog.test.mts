// The catalog-unit evidence fallbacks (SB-0127): a unit ships its evidence record, but the digests R1 compares
// must reflect the project's *current* files (renames undone) — a post-green edit fails even when the frozen
// catalog blob still holds the shipped content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { runChecks } from '../checks/run.mjs';
import { hashOf } from '../lib/files.mjs';
import { catalogEvidence } from '../lib/evidence-catalog.mjs';
import { contextFiles, implFiles } from '../lib/evidence.mjs';
import { fixture, must } from './helpers.mjs';
import { CODE_FILE, PROBE, SPEC_FILE, writeGreen, writeProbe } from './lifecycle-helpers.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';

const R1 = async (dir: string): Promise<{ errors: { msg: string }[] }> =>
  must((await runChecks(dir, { only: ['R1'] })).results.find((x) => x.id === 'R1'), 'the R1 result');
const msgs = (r: { errors: { msg: string }[] }): string => r.errors.map((e) => e.msg).join('\n');

// Installs a minimal harness/catalog unit for probe: one blob per file (project content where the file exists,
// a placeholder where the project does not have it) and a manifest naming them, like catalog:build would.
async function installUnit(dir: string, name: string, contract: ComponentContract): Promise<string[]> {
  const spec = contract.realizations?.web?.spec ?? SPEC_FILE;
  const files = [...new Set([`spec/components/${name}/contract.json`, spec, ...implFiles(dir, name, contract), ...contextFiles(dir, name, contract, spec)])];
  const unit = { name, component: 'Probe', displayName: 'Probe', tier: 1, status: 'beta', tag: 'sb-probe', prefix: 'sb', dependsOn: [], uses: [], files: [] as { path: string; hash: string }[] };
  for (const file of files) {
    const content = existsSync(join(dir, file)) ? await readFile(join(dir, file), 'utf8') : `// shipped by the unit: ${file}\n`;
    const hash = hashOf(content);
    unit.files.push({ path: file, hash });
    await mkdir(join(dir, 'harness/catalog', name, 'files'), { recursive: true });
    await writeFile(join(dir, 'harness/catalog', name, 'files', hash), content);
  }
  await mkdir(join(dir, 'harness/catalog', name), { recursive: true });
  await writeFile(join(dir, 'harness/catalog', name, 'manifest.json'), JSON.stringify(unit, null, 2) + '\n');
  return files;
}

test('a catalog unit makes R1 pass on an untouched install, and a post-green implementation edit fails even though the unit still ships the old blob', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await writeGreen(dir, contract);
  await installUnit(dir, 'probe', contract);
  const unit = must(catalogEvidence(dir, 'probe'), 'the catalog evidence');
  assert.equal(msgs(await R1(dir)), '', 'the untouched install passes');
  await writeFile(join(dir, CODE_FILE), (await readFile(join(dir, CODE_FILE), 'utf8')) + '\n// a real edit after the green run\n');
  assert.match(msgs(await R1(dir)), /green evidence is stale/, 'the edit fails R1 even with the frozen blob still matching the green run');
  const drifted = must(catalogEvidence(dir, 'probe'), 'the catalog evidence after the edit');
  assert.notEqual(drifted.runInputs.impl[CODE_FILE], unit.runInputs.impl[CODE_FILE], 'the canonical digest follows the current file, not the blob');
  assert.equal(drifted.project.impl[CODE_FILE], must(drifted.runInputs.impl[CODE_FILE], 'the plain digest'), 'with no renames the plain and canonical digests agree');
  await rm(dir, { recursive: true });
});

test('the frozen blob is only a fallback: a file the project does not have digests from the unit, and "absent" as the project sees it', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await writeGreen(dir, contract);
  await installUnit(dir, 'probe', contract);
  const before = must(catalogEvidence(dir, 'probe'), 'the catalog evidence');
  await rm(join(dir, CODE_FILE));
  const after = must(catalogEvidence(dir, 'probe'), 'the catalog evidence with the file removed');
  assert.equal(after.runInputs.impl[CODE_FILE], before.runInputs.impl[CODE_FILE], 'the shipped blob digests the absent file');
  assert.equal(after.project.impl[CODE_FILE], 'absent', 'the project side records it as absent, like a recorded run does');
  await rm(dir, { recursive: true });
});

test('a recorded token rename is undone from the project files: the canonical contract names the old token paths, and an edit beyond the rename still fails', async () => {
  const dir = await fixture();
  await writeProbe(dir, { status: 'beta' });
  await writeFile(join(dir, 'spec/tokens/renames.json'), JSON.stringify({ $description: 'test', renames: [{ from: 'color.background', to: 'color.surface', date: '2026-12-10' }] }) + '\n');
  // The project files carry the rename; the catalog unit ships what the component said before it.
  const renamed = JSON.parse(await readFile(join(dir, 'spec/components/probe/contract.json'), 'utf8')) as ComponentContract;
  renamed.tokens = { 'probe.bg': '{color.surface}' };
  await writeFile(join(dir, 'spec/components/probe/contract.json'), JSON.stringify(renamed, null, 2) + '\n');
  await writeGreen(dir, renamed);
  await installUnit(dir, 'probe', renamed);
  const unit = must(catalogEvidence(dir, 'probe'), 'the catalog evidence');
  assert.deepEqual(unit.contract.tokens, PROBE.tokens, 'the canonical contract names the token paths the unit shipped before the rename');
  assert.notDeepEqual(unit.contract.tokens, renamed.tokens);
  assert.equal(msgs(await R1(dir)), '', 'a mechanical rename still passes: the green run matches the un-renamed digests');
  // And an edit beyond the rename is a real edit: neither the plain nor the canonical digests match any more.
  await writeFile(join(dir, CODE_FILE), (await readFile(join(dir, CODE_FILE), 'utf8')) + '\n// edited after the rename\n');
  assert.match(msgs(await R1(dir)), /green evidence is stale/);
  await rm(dir, { recursive: true });
});
