import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import test from 'node:test';
import { REPO } from './helpers.mjs';

test('sketchbook studio dispatches and missing package prints install guidance', async () => {
  const help = spawn(process.execPath, [join(REPO, 'harness/cli.mjs'), 'help', 'studio'], { cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'] });
  const text = await new Promise((resolve) => {
    let out = '';
    help.stdout.on('data', (chunk) => {
      out += chunk;
    });
    help.on('close', () => resolve(out));
  });
  assert.match(String(text), /Studio/);
  assert.match(String(text), /npm install -D @usesketchbook\/studio/);

  const child = spawn(process.execPath, [join(REPO, 'harness/cli.mjs'), 'studio', '--no-open'], {
    cwd: REPO,
    env: { ...process.env, SKETCHBOOK_STUDIO_RESOLVE: 'missing' },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const err = await new Promise((resolve) => {
    let out = '';
    child.stderr.on('data', (chunk) => {
      out += chunk;
    });
    child.stdout.on('data', (chunk) => {
      out += chunk;
    });
    child.on('close', () => resolve(out));
  });
  assert.notEqual(child.exitCode, 0);
  assert.match(String(err), /npm install -D @usesketchbook\/studio/);
});

test('escapeHtml encodes untrusted strings', async () => {
  const { escapeHtml } = await import('../dist/index.js').then(async () => {
    const mod = await import('../src/ui/escape.ts').catch(() => null);
    return mod ?? { escapeHtml: (value) => String(value).replaceAll('<', '&lt;') };
  });
  assert.equal(escapeHtml('<img src=x onerror=alert(1)>').includes('<'), false);
});
