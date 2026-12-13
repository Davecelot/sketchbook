import { test } from 'node:test';
import assert from 'node:assert/strict';
import { appendFile, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { runChecks } from '../checks/run.mjs';
import { hashOf } from '../lib/files.mjs';
import { contextFiles, runInputs } from '../lib/evidence.mjs';
import { shippedEvidenceDiffers, shippedUnitFile } from '../lib/shipped-unit.mjs';
import { fixture, edit, ROOT, must } from './helpers.mjs';
import { barrel } from '../../scripts/build-barrel.mjs';
import type { Realization } from '../../generated/types/contract.js';
import { CODE_FILE, SPEC_FILE, installUnit, writeGreen, writeProbe } from './lifecycle-helpers.mjs';
import type { HarnessConfigJson } from '../../generated/types/harness-config.js';

const CLI = join(ROOT, 'harness/cli.mjs');
const sb = (dir: string, ...args: string[]) => spawnSync(process.execPath, [CLI, ...args], { cwd: dir, encoding: 'utf8' });
const R1 = async (dir: string): Promise<string> =>
  must((await runChecks(dir, { only: ['R1'] })).results.find((x) => x.id === 'R1'), 'the R1 result').errors.map((e) => e.msg).join('\n');

const SCSS = 'src/components/probe/Probe.scss';
const STORIES = 'src/components/probe/Probe.stories.ts';
const files: Realization = { status: 'complete', files: [CODE_FILE, SCSS, STORIES], spec: SPEC_FILE };

for (const gone of [SCSS, STORIES]) {
  test(`a deleted ${gone.split('.').slice(1).join('.')} the contract lists makes the green evidence stale, even with a catalog unit that ships it`, async () => {
    const dir = await fixture();
    await mkdir(join(dir, 'src/components/probe'), { recursive: true });
    await writeFile(join(dir, SCSS), ':host { display: block; }\n');
    await writeFile(join(dir, STORIES), "export default { title: 'Components/Probe' };\n");
    const contract = await writeProbe(dir, { status: 'beta', realizations: { web: files } });
    await writeGreen(dir, contract);
    await installUnit(dir, 'probe', contract);
    assert.equal(await R1(dir), '', 'the untouched install passes');
    await rm(join(dir, gone));
    assert.match(await R1(dir), /green evidence is stale/);
    await rm(dir, { recursive: true });
  });
}

test('R1 accepts green recorded before a token rename only through the un-renamed digests', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await appendFile(join(dir, SPEC_FILE), "const bg = 'var(--sb-color-background)';\n");
  await writeFile(join(dir, 'src/index.ts'), barrel(dir));
  await writeGreen(dir, contract);
  const before = runInputs(dir, 'probe', contract, SPEC_FILE);
  const r = sb(dir, 'tokens', 'rename', 'color.background', 'color.canvas');
  assert.equal(r.status === 0 || r.status === 2, true, r.stdout + r.stderr);
  assert.match(await readFile(join(dir, 'spec/components/probe/contract.json'), 'utf8'), /color\.canvas/, 'the rename reached the contract');
  assert.notEqual(runInputs(dir, 'probe', contract, SPEC_FILE).spec, before.spec, 'the rename reached the spec, so the plain digests no longer match');
  assert.equal(await R1(dir), '');
  await rm(dir, { recursive: true });
});

test('R1 accepts green (and stable coverage) recorded before sketchbook prefix only through the sb-spelled digests and coverage', async () => {
  const dir = await fixture();
  const titles = ['sb-probe renders a native button', 'variant and size reflect'];
  const contract = await writeProbe(dir, { status: 'stable', coverage: ['sb-probe renders'] });
  await writeFile(join(dir, 'spec/components/probe/contract.md'), '# Probe\n\nA probe component used only by tests.\n');
  await writeGreen(dir, contract, { passing: titles });
  const before = runInputs(dir, 'probe', contract, SPEC_FILE);
  assert.equal(await R1(dir), '', 'stable before the prefix change');
  const r = sb(dir, 'prefix', 'acme');
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const now = JSON.parse(await readFile(join(dir, 'spec/components/probe/contract.json'), 'utf8')) as typeof contract;
  assert.deepEqual(now.realizations?.web?.coverage, ['acme-probe renders'], 'the prefix reached the coverage');
  assert.notDeepEqual(runInputs(dir, 'probe', now, SPEC_FILE).impl, before.impl, 'the prefix reached the code');
  assert.equal(await R1(dir), '');
  await rm(dir, { recursive: true });
});

test('stable coverage matches each entry against one passing title, never across two', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'stable', coverage: ['its label\nvariant'] });
  await writeGreen(dir, contract);
  assert.match(await R1(dir), /coverage with no passing test/);
  await rm(dir, { recursive: true });
});

test('evidence scope follows relative imports of the Storybook preview within .storybook/, not manager chrome', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await appendFile(join(dir, '.storybook/preview.ts'), "import './decorators';\n");
  await writeFile(join(dir, '.storybook/decorators.ts'), "import { theme } from './theme.js';\nexport const decorators = [theme];\n");
  await writeFile(join(dir, '.storybook/theme.ts'), 'export const theme = 1;\n');
  await writeFile(join(dir, '.storybook/manager.ts'), "import './theme';\n");
  const scope = contextFiles(dir, 'probe', contract, SPEC_FILE);
  assert.ok(scope.includes('.storybook/decorators.ts') && scope.includes('.storybook/theme.ts'), scope.join(', '));
  assert.ok(!scope.includes('.storybook/manager.ts'));
  await writeGreen(dir, contract);
  await appendFile(join(dir, '.storybook/theme.ts'), 'export const changed = true;\n');
  assert.match(await R1(dir), /green evidence is stale/);
  await rm(dir, { recursive: true });
});

test('shippedUnitFile returns null for a blob that does not match its manifest hash', async () => {
  const dir = await fixture();
  const contract = await writeProbe(dir, { status: 'beta' });
  await installUnit(dir, 'probe', contract);
  assert.match(must(shippedUnitFile(dir, 'probe', CODE_FILE), 'the shipped file'), /SbProbe/);
  const manifest = JSON.parse(await readFile(join(dir, 'harness/catalog/probe/manifest.json'), 'utf8')) as { files: { path: string; hash: string }[] };
  const hash = must(manifest.files.find((f) => f.path === CODE_FILE), 'the manifest entry').hash;
  assert.equal(hash, hashOf(await readFile(join(dir, CODE_FILE), 'utf8')));
  await writeFile(join(dir, 'harness/catalog/probe/files', hash), 'export const tampered = true;\n');
  assert.equal(shippedUnitFile(dir, 'probe', CODE_FILE), null);
  await rm(dir, { recursive: true });
});

test('shippedEvidenceDiffers: an untouched install is the shipped record; a local edit, a missing manifest or a missing blob is not', async () => {
  const dir = await fixture();
  await mkdir(join(dir, 'harness/catalog'), { recursive: true });
  const engine = join(ROOT, 'harness/catalog/button');
  spawnSync('cp', ['-R', engine, join(dir, 'harness/catalog/button')]);
  await writeFile(join(dir, 'harness/catalog/index.json'), JSON.stringify({ prefix: 'sb', components: ['button'], kits: [] }) + '\n');
  await edit<HarnessConfigJson>(dir, 'harness.config.json', (j) => { j.approval = { ...j.approval, requireRecord: true }; });
  await rm(join(dir, 'spec/components/button/plan.md'), { force: true });
  await rm(join(dir, 'spec/components/button/approved.json'), { force: true });
  const planNeeded = async (): Promise<boolean> => must((await runChecks(dir, { only: ['C4'] })).results[0], 'the C4 result').errors.some((e) => e.token === 'button' && /missing plan/.test(e.msg));
  assert.equal(shippedEvidenceDiffers(dir, 'button'), false, 'the installed record is the shipped one');
  assert.equal(await planNeeded(), false, 'an untouched install needs no plan');
  const evidence = join(dir, 'spec/components/button/evidence.json');
  const shipped = await readFile(evidence, 'utf8');
  await writeFile(evidence, shipped.replace('"failed": 0', '"failed": 0, "local": true'));
  assert.equal(shippedEvidenceDiffers(dir, 'button'), true);
  assert.equal(await planNeeded(), true, 'locally recorded evidence makes the plan required again');
  await writeFile(evidence, shipped);
  const manifestFile = join(dir, 'harness/catalog/button/manifest.json');
  const manifest = JSON.parse(await readFile(manifestFile, 'utf8')) as { files: { path: string; hash: string }[] };
  const blob = join(dir, 'harness/catalog/button/files', must(manifest.files.find((f) => f.path === 'spec/components/button/evidence.json'), 'the evidence entry').hash);
  const blobText = await readFile(blob, 'utf8');
  await rm(blob);
  assert.equal(shippedEvidenceDiffers(dir, 'button'), true, 'a missing blob');
  await writeFile(blob, blobText);
  await rm(manifestFile);
  assert.equal(shippedEvidenceDiffers(dir, 'button'), true, 'a missing manifest');
  await rm(dir, { recursive: true });
});
