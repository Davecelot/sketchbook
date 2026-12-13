// Check F2 and the options-docs generator: the generated regions of the foundations reference guides
// (Options tables) are rendered from the standards catalog (harness/standards/*.json), spliced between
// options-doc:generated markers, and drift between the two is rejected. Rendering itself is
// unit-tested; drift is tested on a fixture.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, writeFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { REFERENCE_REGIONS, endMarker, extractRegion, presetRegion, spliceRegion, startMarker } from '../lib/options-docs.mjs';
import { loadCatalog, type Family } from '../standards/resolve.mjs';
import { runChecks } from '../checks/run.mjs';
import { fixture, failing, PARTS } from './helpers.mjs';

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

test('F2 passes the current repository (the generator owns the regions)', async () => {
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
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
