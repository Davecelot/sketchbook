import assert from 'node:assert/strict';
import { linkSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  exportTokens,
  parseMarkdown,
  previewTokenWrite,
  safeMarkdownHref,
  saveTokenWrite,
  TerminalHub,
  terminalStatus,
  writeContainedFile,
} from '../dist/index.js';
import { headers, mutate, REPO, withStudio } from './helpers.mjs';

function write(root, rel, body) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-v11-'));
  write(dir, 'harness.config.json', '{"prefix":"sb"}');
  write(dir, 'brand.config.json', '{"name":"v11"}');
  write(dir, 'spec/registry.json', '{"components":[]}');
  write(dir, 'spec/tokens/semantic/light.tokens.json', '{"color":{"background":{"$value":"#ffffff"}}}\n');
  write(dir, 'spec/tokens/foundation/color.tokens.json', '{"color":{"white":{"$value":"#ffffff"}}}\n');
  return dir;
}

test('token edit rejects symlink, hard-link, and invalid JSON, then saves with confirmation', async () => {
  const dir = fixture();
  try {
    const preview = previewTokenWrite(dir, 'spec/tokens/semantic/light.tokens.json', '{"color":{"background":{"$value":"#fafafa"}}}');
    assert.match(preview.after, /#fafafa/);
    assert.throws(() => saveTokenWrite(dir, 'spec/tokens/semantic/light.tokens.json', preview.after, false), /confirmation/);
    const saved = saveTokenWrite(dir, 'spec/tokens/semantic/light.tokens.json', preview.after, true);
    assert.match(saved.text, /#fafafa/);
    assert.throws(() => previewTokenWrite(dir, 'spec/tokens/semantic/light.tokens.json', '[]'), /JSON object/);
    write(dir, 'secret.txt', 'nope');
    symlinkSync('/etc/passwd', join(dir, 'spec/tokens/semantic/escape.tokens.json'));
    assert.equal(writeContainedFile(dir, 'spec/tokens/semantic/escape.tokens.json', '{}\n'), false);
    linkSync(join(dir, 'spec/tokens/foundation/color.tokens.json'), join(dir, 'spec/tokens/foundation/alias.tokens.json'));
    assert.equal(writeContainedFile(dir, 'spec/tokens/foundation/color.tokens.json', '{"color":{}}\n'), false);
    await withStudio(async (handle) => {
      const denied = await mutate(handle, '/api/tokens/save', { path: 'spec/tokens/semantic/light.tokens.json', text: preview.after, confirm: true }, { 'X-Studio-CSRF': 'nope' });
      assert.equal(denied.status, 403);
      const exported = await fetch(`${handle.url}/api/tokens/export?format=json`, { headers: headers(handle) });
      assert.equal(exported.status, 200);
      const json = await exported.json();
      assert.ok(json['spec/tokens/semantic/light.tokens.json']);
      const css = await fetch(`${handle.url}/api/tokens/export?format=css`, { headers: headers(handle) });
      assert.equal(css.status, 200);
      assert.match(await css.text(), /--sb-/);
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('token export reflects live workspace tokens', () => {
  const json = exportTokens(REPO, 'json');
  assert.match(json.body, /spec\/tokens\/semantic\/light.tokens.json/);
  const css = exportTokens(REPO, 'css');
  assert.match(css.body, /--sb-color-background/);
});

test('markdown parser keeps structure and blocks unsafe links', () => {
  const blocks = parseMarkdown('# Title\n\nHello **world** and *you*.\n\n- one\n- two\n\n```\n<script>alert(1)</script>\n```\n\n[ok](https://example.com) [bad](javascript:alert(1)) [data](data:text/html,hi)');
  assert.equal(blocks[0].type, 'heading');
  assert.equal(safeMarkdownHref('javascript:alert(1)'), null);
  assert.equal(safeMarkdownHref('data:text/html,hi'), null);
  assert.equal(safeMarkdownHref('https://example.com'), 'https://example.com');
  assert.equal(safeMarkdownHref('docs/cli.md'), 'docs/cli.md');
  const dumped = JSON.stringify(blocks);
  assert.equal(dumped.includes('javascript:'), false);
  assert.match(dumped, /<script>alert\(1\)<\/script>/);
});

test('terminal status reports fallback or pty and rejects unauthenticated sockets', async () => {
  const status = terminalStatus();
  assert.ok(status.mode === 'pty' || status.mode === 'fallback');
  await withStudio(async (handle) => {
    const info = await fetch(`${handle.url}/api/terminal`, { headers: headers(handle) });
    assert.equal(info.status, 200);
    const created = await mutate(handle, '/api/terminal/sessions', { cwd: '.' });
    assert.equal(created.status, 200);
    const session = await created.json();
    assert.ok(session.id);
    assert.ok(session.token);

    const noAuth = await fetch(`${handle.url}/api/terminal/sessions`, {
      method: 'POST',
      headers: { ...headers(handle), Origin: handle.url, 'Content-Type': 'application/json' },
      body: JSON.stringify({ cwd: '.' }),
    });
    assert.equal(noAuth.status, 403);

    const foreign = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${handle.port}/api/terminal/socket?session=${session.id}&token=${session.token}`, {
        headers: { Origin: 'http://evil.example', Host: `127.0.0.1:${handle.port}` },
      });
      ws.addEventListener('open', () => {
        ws.close();
        resolve('open');
      });
      ws.addEventListener('error', () => resolve('error'));
      setTimeout(() => reject(new Error('ws timeout')), 4000);
    });
    assert.equal(foreign, 'error');

    const badToken = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${handle.port}/api/terminal/socket?session=${session.id}&token=nope`, {
        headers: { Origin: handle.url, Host: `127.0.0.1:${handle.port}` },
      });
      ws.addEventListener('message', () => resolve('ready'));
      ws.addEventListener('close', () => resolve('close'));
      ws.addEventListener('error', () => resolve('error'));
      setTimeout(() => reject(new Error('ws timeout')), 4000);
    });
    assert.notEqual(badToken, 'ready');

    const outside = await mutate(handle, '/api/terminal/sessions', { cwd: '../' });
    assert.equal(outside.status, 400);
  });
});

test('forced pipe fallback still starts a session', async () => {
  const previous = process.env.STUDIO_FORCE_PIPE;
  process.env.STUDIO_FORCE_PIPE = '1';
  try {
    assert.equal(terminalStatus().mode, 'fallback');
    await withStudio(async (handle) => {
      const created = await mutate(handle, '/api/terminal/sessions', { cwd: '.' });
      assert.equal(created.status, 200);
      const session = await created.json();
      assert.equal(session.mode, 'fallback');
      const ready = await new Promise((resolve, reject) => {
        const ws = new WebSocket(`ws://127.0.0.1:${handle.port}/api/terminal/socket?session=${session.id}&token=${session.token}`, {
          headers: { Origin: handle.url, Host: `127.0.0.1:${handle.port}` },
        });
        ws.addEventListener('message', (event) => {
          const payload = JSON.parse(String(event.data));
          if (payload.type === 'ready') {
            ws.close();
            resolve(payload.mode);
          }
        });
        ws.addEventListener('error', () => reject(new Error('fallback ws failed')));
        setTimeout(() => reject(new Error('fallback ws timeout')), 4000);
      });
      assert.equal(ready, 'fallback');
    });
  } finally {
    if (previous === undefined) delete process.env.STUDIO_FORCE_PIPE;
    else process.env.STUDIO_FORCE_PIPE = previous;
  }
});

test('component preview helpers stay free of innerHTML in the preview module', () => {
  const source = readFileSync(new URL('../src/ui/component-preview.ts', import.meta.url), 'utf8');
  assert.equal(source.includes('.innerHTML'), false);
  assert.equal(source.includes('innerHTML ='), false);
  const markdown = readFileSync(new URL('../src/ui/dom.ts', import.meta.url), 'utf8');
  assert.equal(markdown.includes('innerHTML'), false);
});

test('malformed JSON token edit returns HTTP 400', async () => {
  const dir = fixture();
  try {
    await withStudio(async (handle) => {
      const res = await mutate(handle, '/api/tokens/preview', {
        path: 'spec/tokens/semantic/light.tokens.json',
        text: '{not json',
      });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.equal(body.error, 'Token file must be valid JSON.');
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('unattached terminal sessions survive the 15s grace period', () => {
  const dir = fixture();
  const hub = new TerminalHub(dir);
  try {
    const session = hub.create('.');
    hub.sweepNow();
    assert.equal(hub.sessionCount(), 1);
    hub.setSessionCreatedAt(session.id, Date.now() - 15_001);
    hub.sweepNow();
    assert.equal(hub.sessionCount(), 0);
  } finally {
    hub.close();
    rmSync(dir, { recursive: true, force: true });
  }
});

test('websocket inbound buffer overflow closes the socket', async () => {
  await withStudio(async (handle) => {
    const created = await mutate(handle, '/api/terminal/sessions', { cwd: '.' });
    assert.equal(created.status, 200);
    const session = await created.json();
    const closed = await new Promise((resolve, reject) => {
      const ws = new WebSocket(`ws://127.0.0.1:${handle.port}/api/terminal/socket?session=${session.id}&token=${session.token}`, {
        headers: { Origin: handle.url, Host: `127.0.0.1:${handle.port}` },
      });
      ws.addEventListener('open', () => {
        ws.send('x'.repeat(70_000));
      });
      ws.addEventListener('close', () => resolve(true));
      ws.addEventListener('error', () => resolve(true));
      setTimeout(() => reject(new Error('overflow ws timeout')), 4000);
    });
    assert.equal(closed, true);
  });
});

test('component inspector renders Preview before Props', () => {
  const source = readFileSync(new URL('../src/ui/main.ts', import.meta.url), 'utf8');
  const preview = source.indexOf('<h3>Preview</h3>');
  const props = source.indexOf('<h3>Props</h3>');
  assert.ok(preview >= 0 && props >= 0);
  assert.ok(preview < props);
});

test('token CSS export uses the workspace prefix', () => {
  const dir = fixture();
  try {
    write(dir, 'harness.config.json', '{"prefix":"acme"}');
    const css = exportTokens(dir, 'css');
    assert.match(css.body, /--acme-/);
    assert.equal(css.body.includes('--sb-'), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
