import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { PARTS, ROOT, fixture, failing, sourceRepoOnly } from './helpers.mjs';
import { runChecks } from '../checks/run.mjs';
import { citedDecisions, decisionSeed, entriesOf, withCompanions } from '../lib/decisions.mjs';
import { parseDecisions } from '../checks/x1-decisions.mjs';
import { parseJson } from '../lib/files.mjs';
import { docFiles, REGIONS, spliceDocsRegion } from '../../scripts/build-docs.mjs';
import { endMarker, extractRegion, startMarker } from '../lib/doc-regions.mjs';

test('docs regions and the seed are fresh (regenerating changes nothing), one block per stable id', sourceRepoOnly, async () => {
  for (const { file, text } of await docFiles(ROOT)) assert.equal(text, await readFile(join(ROOT, file), 'utf8'), `${file}: run npm run build:docs`);
  for (const r of REGIONS) {
    const found = extractRegion(await readFile(join(ROOT, r.file), 'utf8'), 'docs', r.id);
    assert.ok(found, `${r.file} holds exactly one docs:generated:${r.id} block`);
  }
});

test('a docs region is adopted above its anchor once, keyed on its id, and broken markers are refused', () => {
  const r = { id: 'starters', file: 'x.md', before: 'Anchor line', region: () => '' };
  const md = 'Intro.\n\nAnchor line.\n';
  const once = spliceDocsRegion(md, r, 'A');
  assert.equal(once, `Intro.\n\n${startMarker('docs', 'starters')}\nA\n${endMarker('docs', 'starters')}\n\nAnchor line.\n`);
  assert.equal(spliceDocsRegion(spliceDocsRegion(once, r, 'B'), r, 'B'), once.replace('\nA\n', '\nB\n'));
  assert.throws(() => spliceDocsRegion(once.replace(endMarker('docs', 'starters'), ''), r, 'B'), /out-of-order docs:generated:starters/);
  assert.throws(() => spliceDocsRegion('no anchor', r, 'B'), /adoption anchor/);
});

test('G1 reports a stale docs region or decision seed in the source repo', async () => {
  const dir = await fixture([...PARTS, 'harness', 'scripts']);
  try {
    assert.deepEqual(failing(await runChecks(dir, { only: ['G1'] })), [], 'the fixture starts fresh');
    const doc = join(dir, 'docs/getting-started.md');
    await writeFile(doc, (await readFile(doc, 'utf8')).replace(/(docs:generated:starters start -->\n)/, '$1| stale | row |\n'));
    const seed = join(dir, 'harness/templates/project/spec/decisions/DECISIONS.md');
    await writeFile(seed, `${await readFile(seed, 'utf8')}stale\n`);
    const outcome = (await runChecks(dir, { only: ['G1'] })).results.find((x) => x.id === 'G1');
    const files = outcome?.errors.map((e) => e.file) ?? [];
    assert.ok(files.includes('docs/getting-started.md') && files.includes('harness/templates/project/spec/decisions/DECISIONS.md'), JSON.stringify(files));
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('the pinned decision seed is exactly the entries the shipped contracts cite and their companions, X1-complete', sourceRepoOnly, async () => {
  const live = await readFile(join(ROOT, 'spec/decisions/DECISIONS.md'), 'utf8');
  const cited = withCompanions(citedDecisions(ROOT), entriesOf(live));
  assert.ok(cited.includes('SB-0169'), 'the lifecycle amendment travels with the lifecycle records it names');
  const seed = await readFile(join(ROOT, 'harness/templates/project/spec/decisions/DECISIONS.md'), 'utf8');
  assert.equal(seed, decisionSeed(live, cited), 'run npm run build:docs');
  const ids = [...entriesOf(seed).keys()];
  assert.deepEqual(ids.sort(), [...cited].sort(), 'the seed carries only cited decisions and their companions');
  const index = seed.split(/\n---\n/)[0] ?? '';
  for (const id of cited) assert.ok(index.includes(id), `${id} is listed in the seed index`);
  const parsed = parseDecisions(seed);
  const problems = parsed.filter((e) => e.missing.length || !e.id || !e.date).map((e) => `${e.id}: ${e.missing.join(', ')}`);
  assert.deepEqual(problems, [], 'every seed entry is a complete X1 record');
  for (const e of parsed) assert.ok(live.includes(e.body.replace(/\n+$/, '')), `${e.id}: the seed keeps the entry verbatim (its recorded Contract-digest only recomputes on the original slice)`);
  // Lifecycle digests recompute against the seed alone: a decision body the recorded digest depended on may not be 'absent'.
  const { lifecycleDigest } = await import('../lib/lifecycle-decisions.mjs');
  const byId = new Map(parsed.map((e) => [e.id, e]));
  const { readdirSync } = await import('node:fs');
  for (const name of readdirSync(join(ROOT, 'spec/components'))) {
    let contract: { decisions?: string[] } | undefined;
    try { contract = parseJson<{ decisions?: string[] }>(await readFile(join(ROOT, `spec/components/${name}/contract.json`), 'utf8')); } catch { continue; }
    for (const id of contract?.decisions ?? []) {
      if (!/^SB-\d{4}$/.test(id) || !byId.get(id)?.digest) continue;
      const recomputed = lifecycleDigest(contract, parsed, id);
      assert.equal(recomputed, byId.get(id)?.digest, `${id}: the seed reproduces the recorded Contract-digest for ${name}`);
    }
  }
});
