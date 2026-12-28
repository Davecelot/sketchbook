import { test } from 'node:test';
import assert from 'node:assert/strict';
import { link, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fixture, ROOT } from './helpers.mjs';

const CLI = join(ROOT, 'harness/cli.mjs');

function generate(dir: string) {
  return spawnSync('node', [CLI, 'generate', '--json'], { cwd: dir, encoding: 'utf8' });
}

test('generate rejects a symlink that escapes the workspace', async () => {
  const dir = await fixture();
  const outside = await mkdtemp(join(tmpdir(), 'sb-generate-escape-'));
  try {
    await writeFile(join(outside, 'secret.tokens.json'), '{"color":{"leak":{"$value":"#000"}}}');
    await rm(join(dir, 'spec/tokens/semantic/light.tokens.json'));
    await symlink(join(outside, 'secret.tokens.json'), join(dir, 'spec/tokens/semantic/light.tokens.json'));
    const result = generate(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /symlink|escape|Absolute/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
    await rm(outside, { recursive: true, force: true });
  }
});

test('generate rejects an absolute parent symlink', async () => {
  const dir = await fixture();
  try {
    await mkdir(join(dir, 'real-tokens/semantic'), { recursive: true });
    await writeFile(join(dir, 'real-tokens/semantic/light.tokens.json'), '{"color":{"ok":{"$value":"#fff"}}}');
    await rm(join(dir, 'spec/tokens'), { recursive: true, force: true });
    await symlink(join(dir, 'real-tokens'), join(dir, 'spec/tokens'));
    const result = generate(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /Absolute symlink|symlink/i);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test('generate rejects a hard-linked regular file', async () => {
  const dir = await fixture();
  try {
    await writeFile(join(dir, 'secret.txt'), 'keep-me');
    await link(join(dir, 'secret.txt'), join(dir, 'alias.txt'));
    const result = generate(dir);
    assert.notEqual(result.status, 0);
    assert.match(`${result.stdout}\n${result.stderr}`, /Hard-linked file/);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
