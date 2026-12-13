// The generated docs regions (npm run build:docs-regions) and the pinned decision seed
// (npm run build:decisions-seed) match what their sources produce today: a stale region or
// a seed the shipped contracts no longer cite fails here, and each generator is idempotent.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { ROOT, sourceRepoOnly } from './helpers.mjs';
import { citedDecisions, decisionSeed, entriesOf } from '../lib/decisions.mjs';
import { parseDecisions } from '../checks/x1-decisions.mjs';
import { parseJson } from '../lib/files.mjs';
import { regionFiles, REGIONS } from '../../scripts/build-docs-regions.mjs';

test('docs regions are fresh (regenerating changes nothing) and idempotent', sourceRepoOnly, async () => {
  for (const { file, text } of await regionFiles(ROOT)) {
    const before = await readFile(join(ROOT, file), 'utf8');
    assert.equal(text, before, `${file}: run npm run build:docs-regions`);
    const again = (await regionFiles(ROOT)).find((r) => r.file === file)?.text;
    assert.equal(again, text, `${file}: the generator is idempotent`);
  }
  for (const r of REGIONS) {
    const md = await readFile(join(ROOT, r.file), 'utf8');
    assert.ok(md.includes('<!-- GENERATED from'), `${r.file} keeps its GENERATED start marker`);
  }
});

test('the pinned decision seed is exactly the entries the shipped contracts cite, X1-complete', sourceRepoOnly, async () => {
  const live = await readFile(join(ROOT, 'spec/decisions/DECISIONS.md'), 'utf8');
  const cited = citedDecisions(ROOT);
  const seed = await readFile(join(ROOT, 'harness/templates/project/spec/decisions/DECISIONS.md'), 'utf8');
  assert.equal(seed, decisionSeed(live, cited), 'run npm run build:decisions-seed');
  const ids = [...entriesOf(seed).keys()];
  assert.deepEqual(ids.sort(), [...cited].sort(), 'the seed carries only cited decisions');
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
