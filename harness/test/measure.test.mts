import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rm } from 'node:fs/promises';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fixture, ROOT } from './helpers.mjs';
import { parseJson } from '../lib/files.mjs';
import { changedBetween, snapshot } from '../lib/measure.mjs';

const sketchbook = (dir: string, ...args: string[]): { changed: string[]; ok: boolean } => {
  const r = spawnSync(process.execPath, [join(ROOT, 'harness/cli.mjs'), ...args, '--json'], { cwd: dir, encoding: 'utf8' });
  return parseJson<{ changed: string[]; ok: boolean }>(r.stdout);
};

test('a --dry-run lists exactly the files the real run changes, regeneration included, and writes nothing', async () => {
  const [dry, real] = await Promise.all([fixture(), fixture()]);
  try {
    const before = snapshot(dry);
    const plan = sketchbook(dry, 'prefix', 'acme', '--dry-run');
    assert.deepEqual(changedBetween(before, snapshot(dry)), [], 'the preview wrote nothing');
    const start = snapshot(real);
    const done = sketchbook(real, 'prefix', 'acme');
    const written = changedBetween(start, snapshot(real));
    assert.ok(done.ok && plan.ok);
    assert.ok(written.includes('generated/css/tokens.css'), 'the token rebuild is part of the change');
    assert.deepEqual(plan.changed, written);
    assert.deepEqual(done.changed, written);
  } finally {
    await Promise.all([rm(dry, { recursive: true, force: true }), rm(real, { recursive: true, force: true })]);
  }
});
