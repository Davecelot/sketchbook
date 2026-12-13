// Check F2 and the options-docs generator: the generated regions of the foundations reference guides
// (Options tables) are rendered from the standards catalog (harness/standards/*.json), spliced between
// options-doc:generated markers, and drift between the two is rejected. Rendering itself is
// unit-tested; drift is tested on a fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { KIND, REFERENCE_REGIONS, presetRegion, spliceRegion } from '../lib/options-docs.mjs';
import * as regions from '../lib/doc-regions.mjs';
import { loadCatalog, type Family } from '../standards/resolve.mjs';
import { runChecks } from '../checks/run.mjs';
import { fixture, failing, PARTS, sourceRepoOnly } from './helpers.mjs';

const startMarker = (label: string): string => regions.startMarker(KIND, label);
const endMarker = (label: string): string => regions.endMarker(KIND, label);
const extractRegion = (md: string, label: string): string | null => regions.extractRegion(md, KIND, label);
const f2Messages = async (dir: string): Promise<string[]> => (await runChecks(dir, { only: ['F2'] })).results.find((r) => r.id === 'F2')?.errors.map((e) => e.msg) ?? [];

const catalog = loadCatalog();
const spec = REFERENCE_REGIONS['spacing-grid.md']![0]!;

const fam = (name: string): Family => {
  const f = catalog[name];
  if (!f) throw new Error(name);
  return f;
};

test('preset region renders id with flags, description, pick-when and source link', () => {
  const region = presetRegion([fam('spacing')], spec)!;
  assert.match(region, /^\| Preset id \| What it is \| Pick it when \| Source \|/);
  assert.match(region, /\| `spacing: grid-4` \(default\) \| Every space is a multiple of 4 px/);
  assert.match(region, /\| `spacing: grid-8` \| .*Coarser 8 px unit.* \| Coarser rhythm, layout-first \| \(8px mini unit\); \[carbondesignsystem\.com\/elements\/2x-grid\/overview\]\(https:\/\/carbondesignsystem\.com\/elements\/2x-grid\/overview\/\) \|/);
  assert.match(region, /`spacing: grid-10` \| .* \| Teams that already think in tens \| ours \|/);
});

test('value-column specs show the derived summary only', () => {
  const region = presetRegion([fam('density')], REFERENCE_REGIONS['density.md']![0]!)!;
  assert.match(region, /\| `density: comfortable` \(default\) \| 32 \/ 36 \/ 40 px \|/);
  const contrast = presetRegion([fam('contrast')], REFERENCE_REGIONS['contrast.md']![0]!)!;
  assert.match(contrast, /\| `contrast: wcag-aaa` \| Text 7:1, large text 4\.5:1, UI 3:1 \|/);
  assert.match(contrast, /`contrast: apca` \(not implemented\)/);
});

test('splice adopts the table after the anchor and keeps the prose around it', () => {
  const md = '## Options\nIntro line.\n\n| Preset id | What it is |\n| --- | --- |\n| old | row |\n\nProse after.\n';
  const once = spliceRegion(md, spec, 'REGION');
  const twice = spliceRegion(once, spec, 'REGION');
  assert.equal(once, twice);
  assert.match(once, /Intro line\.\n\n<!-- options-doc:generated:spacing start -->\nREGION\n<!-- options-doc:generated:spacing end -->\n\nProse after\./);
  assert.equal(extractRegion(once, 'spacing'), 'REGION');
  assert.equal(extractRegion(md, 'spacing'), null);
  assert.equal(spliceRegion('no anchor here', spec, 'REGION'), 'no anchor here');
});

test('splice refuses broken markers instead of leaving a stray one or dropping prose', () => {
  const open = startMarker('spacing');
  const close = endMarker('spacing');
  const cases = {
    'a start without an end': `## Options\n${open}\n| a | b |\n\nProse after.\n`,
    'an end before the start': `## Options\n${close}\n| a | b |\n${open}\n\nProse after.\n`,
    'a duplicated block': `## Options\n${open}\nA\n${close}\n\nProse.\n\n${open}\nB\n${close}\n`,
  };
  for (const [what, md] of Object.entries(cases)) {
    assert.throws(() => spliceRegion(md, spec, 'REGION'), (e: Error & { fix?: string }) => /unmatched, duplicated or out-of-order/.test(e.message) && Boolean(e.fix), what);
  }
});

test('F2 passes the current repository (the generator owns the regions)', sourceRepoOnly, async () => {
  const r = await runChecks(process.cwd(), { only: ['F2'] });
  assert.deepEqual(failing(r), []);
});

test('F2 rejects drift between the standards catalog and the generated region', async () => {
  const dir = await fixture([...PARTS, 'harness']);
  try {
    const mdPath = join(dir, 'harness/templates/agent-catalog/foundations/references/spacing-grid.md');
    const md = await readFile(mdPath, 'utf8');
    assert.ok(md.includes(startMarker('spacing')), 'the fixture installs the generated regions');
    // Drift: a pick-when changed in the guide without the standards catalog.
    await writeFile(mdPath, md.replace('Coarser rhythm, layout-first', 'Changed by the test.'));
    const drift = await runChecks(dir, { only: ['F2'] });
    assert.deepEqual(failing(drift), ['F2']);
    const outcome = drift.results.find((r) => r.id === 'F2');
    assert.ok(outcome && outcome.errors.length, 'F2 reports the drift');
    assert.match(outcome.errors[0]!.msg, /spacing region differs/);
    // Unmatched markers also fail.
    await writeFile(mdPath, md.replace(endMarker('spacing'), ''));
    const unmatched = await runChecks(dir, { only: ['F2'] });
    assert.deepEqual(failing(unmatched), ['F2']);
    // Out-of-order markers and a duplicated block fail.
    await writeFile(mdPath, md.replace(startMarker('spacing'), 'TMP').replace(endMarker('spacing'), startMarker('spacing')).replace('TMP', endMarker('spacing')));
    assert.deepEqual(await f2Messages(dir), ['unmatched, duplicated or out-of-order options-doc:generated:spacing markers']);
    const region = md.slice(md.indexOf(startMarker('spacing')), md.indexOf(endMarker('spacing')) + endMarker('spacing').length);
    await writeFile(mdPath, `${md}\n${region}\n`);
    assert.deepEqual(await f2Messages(dir), ['unmatched, duplicated or out-of-order options-doc:generated:spacing markers']);
    // A section without markers is not generated.
    await writeFile(mdPath, md.replace(startMarker('spacing'), '').replace(endMarker('spacing'), ''));
    assert.deepEqual(await f2Messages(dir), ['spacing section is not generated from harness/standards']);
    // A guide listed in REFERENCE_REGIONS that is gone.
    await writeFile(mdPath, md);
    await rm(join(dir, 'harness/templates/agent-catalog/foundations/references/radius.md'));
    assert.deepEqual(await f2Messages(dir), ['reference guide listed in REFERENCE_REGIONS is missing']);
    // A family the catalog in this repo does not have.
    await rm(join(dir, 'harness/standards/motion.json'));
    assert.deepEqual(await f2Messages(dir), ['unknown standards family: motion', 'reference guide listed in REFERENCE_REGIONS is missing']);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
