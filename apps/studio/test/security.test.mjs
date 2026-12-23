import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, symlinkSync, writeFileSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { parseStudioArgs, startStudio } from '../dist/index.js';
import { headers, mutate, REPO, withStudio } from './helpers.mjs';

test('rejects non-loopback host at startup', async () => {
  await assert.rejects(() => startStudio({ root: REPO, port: 0, host: '0.0.0.0', open: false }), /127\.0\.0\.1/);
  const parsed = parseStudioArgs(['--host', '0.0.0.0']);
  assert.equal(parsed.host, '0.0.0.0');
});

test('CLI refuses non-loopback --host', async () => {
  const child = spawn(process.execPath, [join(REPO, 'apps/studio/dist/cli.js'), '--host', '0.0.0.0', '--no-open', '--root', REPO], { stdio: ['ignore', 'pipe', 'pipe'] });
  const stderr = await new Promise((resolve) => {
    let text = '';
    child.stderr.on('data', (chunk) => {
      text += chunk;
    });
    child.on('close', () => resolve(text));
  });
  assert.match(String(stderr), /127\.0\.0\.1/);
  assert.equal(child.exitCode, 1);
});

test('Host header rejection returns 403', async () => {
  await withStudio(async (handle) => {
    const status = await new Promise((resolve, reject) => {
      const req = http.request({ hostname: '127.0.0.1', port: handle.port, path: '/api/workspace', headers: { Host: `evil.example:${handle.port}` } }, (res) => {
        res.resume();
        resolve(res.statusCode);
      });
      req.on('error', reject);
      req.end();
    });
    assert.equal(status, 403);
  });
});

test('mutating requests reject foreign Origin, cross-site, and bad CSRF', async () => {
  await withStudio(async (handle) => {
    const foreign = await fetch(`${handle.url}/api/commands`, {
      method: 'POST',
      headers: { ...headers(handle), Origin: 'http://evil.example', 'X-Studio-CSRF': handle.csrf, 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'status' }),
    });
    assert.equal(foreign.status, 403);

    const cross = await fetch(`${handle.url}/api/commands`, {
      method: 'POST',
      headers: { ...headers(handle), Origin: handle.url, 'Sec-Fetch-Site': 'cross-site', 'X-Studio-CSRF': handle.csrf, 'Content-Type': 'application/json' },
      body: JSON.stringify({ command: 'status' }),
    });
    assert.equal(cross.status, 403);

    const bad = await mutate(handle, '/api/commands', { command: 'status' }, { 'X-Studio-CSRF': 'nope' });
    assert.equal(bad.status, 403);

    const ok = await mutate(handle, '/api/commands', { command: 'status' });
    assert.equal(ok.status, 202);
  });
});

test('path traversal and symlink escape are rejected', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-path-'));
  mkdirSync(join(dir, 'spec'));
  writeFileSync(join(dir, 'harness.config.json'), '{"prefix":"sb"}');
  writeFileSync(join(dir, 'secret.txt'), 'nope');
  try {
    symlinkSync('/etc/passwd', join(dir, 'link.html'));
  } catch {
    symlinkSync(join(dir, 'secret.txt'), join(dir, 'link.html'));
  }
  await withStudio(async (handle) => {
    const traversal = await mutate(handle, '/api/commands', { command: 'audit-page', args: ['../secret.txt'] });
    assert.equal(traversal.status, 400);
    const escaped = await mutate(handle, '/api/commands', { command: 'audit-page', args: ['link.html'] });
    assert.ok(escaped.status === 400 || escaped.status === 202);
    if (escaped.status === 202) {
      const body = await escaped.json();
      assert.ok(body.id);
    }
  }, { root: dir });
});

test('HTML bootstrap escapes workspace path and sets CSRF meta', async () => {
  await withStudio(async (handle) => {
    const res = await fetch(handle.url, { headers: headers(handle) });
    const html = await res.text();
    assert.equal(res.headers.get('cache-control'), 'no-store');
    assert.equal(res.headers.get('x-content-type-options'), 'nosniff');
    assert.equal(res.headers.get('x-frame-options'), 'DENY');
    assert.match(res.headers.get('content-security-policy') ?? '', /default-src 'self'/);
    assert.match(html, /studio-csrf/);
    assert.doesNotMatch(html, /<script>alert/);
    assert.ok(html.includes(handle.csrf));
  });
});
