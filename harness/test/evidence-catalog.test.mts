// The catalog-unit evidence fallbacks (SB-0127): a unit ships its evidence record, but the digests R1 compares
// must reflect the project's *current* files (renames undone) — a post-green edit fails even when the frozen
// catalog blob still holds the shipped content.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { runChecks } from '../checks/run.mjs';
import { catalogEvidence } from '../lib/evidence-catalog.mjs';
import { fixture, must } from './helpers.mjs';
import { CODE_FILE, PROBE, installUnit, writeGreen, writeProbe } from './lifecycle-helpers.mjs';
import type { ComponentContract } from '../../generated/types/contract.js';

const R1 = async (dir: string): Promise<{ errors: { msg: string }[] }> =>
  must((await runChecks(dir, { only: ['R1'] })).results.find((x) => x.id === 'R1'), 'the R1 result');
const msgs = (r: { errors: { msg: string }[] }): string => r.errors.map((e) => e.msg).join('\n');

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
