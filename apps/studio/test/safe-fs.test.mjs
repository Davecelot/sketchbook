import assert from 'node:assert/strict';
import { execSync } from 'node:child_process';
import { linkSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { containedRealpath, listTokenFiles, readContainedFile } from '../dist/index.js';
import { mutate, withStudio } from './helpers.mjs';

function write(root, rel, body) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-safe-fs-'));
  write(dir, 'harness.config.json', '{"prefix":"sb"}');
  write(dir, 'brand.config.json', '{"name":"safe"}');
  write(dir, 'spec/registry.json', '{"components":[]}');
  write(dir, 'spec/tokens/semantic/light.tokens.json', '{"color":{"ok":{"$value":"#fff"}}}');
  return dir;
}

test('listTokenFiles does not leak names when the semantic directory is an absolute symlink', async () => {
  const dir = fixture();
  try {
    mkdirSync(join(dir, 'outside'));
    writeFileSync(join(dir, 'outside', 'secret.tokens.json'), '{}');
    rmSync(join(dir, 'spec/tokens/semantic'), { recursive: true, force: true });
    symlinkSync(join(dir, 'outside'), join(dir, 'spec/tokens/semantic'));
    assert.deepEqual(listTokenFiles(dir), []);
    await withStudio(async (handle) => {
      const res = await fetch(`${handle.url}/api/workspace`, { headers: { Host: `127.0.0.1:${handle.port}` } });
      const body = await res.json();
      assert.deepEqual(body.tokens, []);
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('containedRealpath rejects absolute parent symlinks', () => {
  const dir = fixture();
  try {
    write(dir, 'real-tokens/semantic/light.tokens.json', '{"color":{"leak":{"$value":"#000"}}}');
    symlinkSync(join(dir, 'real-tokens'), join(dir, 'spec/tokens-link'));
    assert.equal(containedRealpath(dir, 'spec/tokens-link/semantic/light.tokens.json'), null);
    assert.equal(readContainedFile(dir, 'spec/tokens-link/semantic/light.tokens.json'), null);
    assert.ok(containedRealpath(dir, 'spec/tokens/semantic/light.tokens.json'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readContainedFile rejects FIFOs without blocking the event loop', () => {
  const dir = fixture();
  try {
    const fifo = join(dir, 'named-pipe.fifo');
    execSync(`mkfifo ${JSON.stringify(fifo)}`);
    assert.equal(readContainedFile(dir, 'named-pipe.fifo'), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('readContainedFile and preview reject hard-linked regular files', async () => {
  const dir = fixture();
  try {
    write(dir, 'secret.txt', 'keep-me');
    linkSync(join(dir, 'secret.txt'), join(dir, 'alias.txt'));
    assert.equal(readContainedFile(dir, 'secret.txt'), null);
    assert.equal(readContainedFile(dir, 'alias.txt'), null);
    await withStudio(async (handle) => {
      const res = await mutate(handle, '/api/preview', { command: 'generate' });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.match(String(body.error), /Hard-linked file/);
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
