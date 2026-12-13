// The rename-aware evidence helpers (SB-0060): `unapplyRenames` turns current text back into what the same files
// said before the recorded token renames, so shipped evidence and catalog units can still be compared to them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rm, writeFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { applyRenames, readRenames, renameProseText, renameSteps, semanticPaths, unapplyRenames } from '../lib/renames.mjs';
import { fixture } from './helpers.mjs';

const RENAMES = [{ from: 'color.primary', to: 'color.accent' }];

test('unapplyRenames reverses applyRenames on code, CSS variables and quoted token paths', () => {
  const before = "const path = 'color.primary'; color: var(--sb-color-primary); background: --sb-color-primary; 'color.primary' in a spec";
  const applied = applyRenames(before, RENAMES, 'sb', { file: 'src/x.ts', paths: ['color.accent'] });
  assert.equal(applied, "const path = 'color.accent'; color: var(--sb-color-accent); background: --sb-color-accent; 'color.accent' in a spec");
  assert.equal(unapplyRenames(applied, RENAMES, 'sb', { file: 'src/x.ts', paths: ['color.accent'] }), before, 'the inverse restores the recorded text exactly');
});

test('unapplyRenames reverses JSON whole-string aliases and values, and never touches partial words', () => {
  const before = '{ "bg": "{color.primary}", "tokens": ["color.primary"], "keep": "color.primaryish" }';
  const applied = applyRenames(before, RENAMES, 'sb', { file: 'a.json', paths: ['color.accent'] });
  assert.equal(applied, '{ "bg": "{color.accent}", "tokens": ["color.accent"], "keep": "color.primaryish" }');
  assert.equal(unapplyRenames(applied, RENAMES, 'sb', { file: 'a.json', paths: ['color.accent'] }), before);
});

test('renameSteps maps a group rename backwards from the paths the project has now, and unapply walks the steps in reverse', () => {
  const renames = [{ from: 'color.primary', to: 'color.accent' }, { from: 'color.accent', to: 'color.brand' }];
  const steps = renameSteps(renames, ['color.brand']);
  assert.deepEqual([...steps[1]!], [['color.accent', 'color.brand']]);
  const text = "var(--sb-color-brand) 'color.brand'";
  const one = unapplyRenames(text, [renames[1]!], 'sb', { file: 'x.ts', paths: ['color.brand'] });
  assert.equal(one, "var(--sb-color-accent) 'color.accent'", 'one step back');
  assert.equal(unapplyRenames(text, renames, 'sb', { file: 'x.ts', paths: ['color.brand'] }), "var(--sb-color-primary) 'color.primary'", 'both steps back, oldest last');
});

test('readRenames and semanticPaths read the project renames.json and semantic token files; files without rules are untouched', async () => {
  const dir = await fixture(['spec']);
  assert.deepEqual(readRenames(dir), [], 'no renames.json means no renames');
  await mkdir(join(dir, 'spec/tokens/semantic'), { recursive: true });
  await writeFile(join(dir, 'spec/tokens/semantic/light.tokens.json'), JSON.stringify({ color: { accent: { value: '#fff' } } }));
  assert.ok(semanticPaths(dir).includes('color.accent'), 'the token paths come from the semantic files');
  await writeFile(join(dir, 'spec/tokens/renames.json'), JSON.stringify({ renames: [{ from: 'color.primary', to: 'color.accent', date: '2026-12-10' }, { from: 'not a path' }, null] }));
  assert.deepEqual(readRenames(dir), [{ from: 'color.primary', to: 'color.accent', date: '2026-12-10' }], 'malformed entries are ignored');
  assert.equal(unapplyRenames('plain prose', readRenames(dir), 'sb', { file: 'docs/readme.md', paths: semanticPaths(dir) }), 'plain prose', 'a file kind without rename rules is returned as is');
  await rm(dir, { recursive: true });
});

test('renameProseText renames whole token paths and group prefixes in prose, never a longer neighbouring token', () => {
  const map = new Map([['color.primary', 'color.accent'], ['color.chart', 'color.series']]);
  const text = 'Use `color.primary` here, color.primary. Keep `color.primary-foreground`, mycolor.primary and color.primary2; color.chart.1 moves.';
  assert.equal(renameProseText(text, map), 'Use `color.accent` here, color.accent. Keep `color.primary-foreground`, mycolor.primary and color.primary2; color.series.1 moves.');
});
