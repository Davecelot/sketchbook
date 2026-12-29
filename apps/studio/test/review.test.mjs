import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { chmodSync, existsSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync, readFileSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { mutate, REPO, withStudio } from './helpers.mjs';

function tempProject() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-review-'));
  mkdirSync(join(dir, 'spec'));
  writeFileSync(join(dir, 'harness.config.json'), '{"prefix":"sb"}');
  writeFileSync(join(dir, 'brand.config.json'), '{"name":"review"}');
  return dir;
}

test('preview rejects an in-workspace absolute symlink and leaves the target untouched', async () => {
  const dir = tempProject();
  try {
    writeFileSync(join(dir, 'secret.txt'), 'keep-me');
    symlinkSync(join(dir, 'secret.txt'), join(dir, 'abs-inside'));
    await withStudio(async (handle) => {
      const res = await mutate(handle, '/api/preview', { command: 'generate' });
      assert.equal(res.status, 400);
      const body = await res.json();
      assert.match(String(body.error), /Absolute symlink/);
    }, { root: dir });
    assert.equal(readFileSync(join(dir, 'secret.txt'), 'utf8'), 'keep-me');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('preview rejects file, dangling, and directory symlink escapes', async () => {
  const dir = tempProject();
  try {
    symlinkSync('/etc/passwd', join(dir, 'escape-file'));
    symlinkSync('/tmp/does-not-exist-studio', join(dir, 'escape-dangling'));
    symlinkSync('/etc', join(dir, 'escape-dir'));
    await withStudio(async (handle) => {
      for (const name of ['escape-file', 'escape-dangling', 'escape-dir']) {
        const res = await mutate(handle, '/api/preview', { command: 'generate' });
        assert.equal(res.status, 400, name);
      }
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('stale source edit returns 409 on apply', async () => {
  await withStudio(async (handle) => {
    const preview = await mutate(handle, '/api/preview', { command: 'add', args: ['Studio Probe'], options: { blank: true } });
    const body = await preview.json();
    assert.equal(preview.status, 200, JSON.stringify(body));
    const target = join(REPO, 'brand.config.json');
    const before = readFileSync(target, 'utf8');
    writeFileSync(target, `${before}\n`);
    try {
      const apply = await mutate(handle, '/api/apply', { operationId: body.operationId, fingerprint: body.fingerprint, confirm: true });
      assert.equal(apply.status, 409);
    } finally {
      writeFileSync(target, before);
    }
  });
});

test('replay and concurrent apply return 409', async () => {
  await withStudio(async (handle) => {
    const preview = await mutate(handle, '/api/preview', { command: 'add', args: ['Studio Probe'], options: { blank: true } });
    const body = await preview.json();
    assert.equal(preview.status, 200, JSON.stringify(body));
    const payload = { operationId: body.operationId, fingerprint: body.fingerprint, confirm: true };
    const [first, second] = await Promise.all([mutate(handle, '/api/apply', payload), mutate(handle, '/api/apply', payload)]);
    const statuses = [first.status, second.status].sort();
    assert.deepEqual(statuses, [202, 409]);
    const replay = await mutate(handle, '/api/apply', payload);
    assert.equal(replay.status, 409);
  });
});

test('cancel and close do not leave completion polling behind', async () => {
  await withStudio(async (handle) => {
    const started = await mutate(handle, '/api/commands', { command: 'check' });
    const { id } = await started.json();
    const cancel = await mutate(handle, `/api/runs/${id}/cancel`, {});
    assert.equal(cancel.status, 200);
    await new Promise((resolve) => setTimeout(resolve, 400));
    const workspace = await fetch(`${handle.url}/api/workspace`, { headers: { Host: `127.0.0.1:${handle.port}` } });
    assert.equal(workspace.status, 200);
  });
});

test('close kills an active child process', async () => {
  const { startStudio } = await import('../dist/index.js');
  const handle = await startStudio({ root: REPO, port: 0, open: false });
  const started = await mutate(handle, '/api/commands', { command: 'check' });
  assert.equal(started.status, 202);
  await new Promise((resolve) => setTimeout(resolve, 300));
  const children = await listDescendants(process.pid);
  assert.ok(children.length > 0);
  await handle.close();
  await new Promise((resolve) => setTimeout(resolve, 2500));
  for (const pid of children) {
    assert.equal(pidAlive(pid), false);
  }
});

function pidAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function listDescendants(rootPid) {
  const found = [];
  const queue = [rootPid];
  while (queue.length) {
    const pid = queue.pop();
    const kids = await pgrepChildren(pid);
    for (const child of kids) {
      found.push(child);
      queue.push(child);
    }
  }
  return found;
}

function pgrepChildren(pid) {
  return new Promise((resolve) => {
    const listed = spawn('pgrep', ['-P', String(pid)], { stdio: ['ignore', 'pipe', 'ignore'] });
    let text = '';
    listed.stdout.on('data', (chunk) => {
      text += chunk;
    });
    listed.on('close', () => {
      resolve(text.split(/\s+/).map((value) => Number(value)).filter((value) => Number.isInteger(value) && value > 0));
    });
  });
}

test('dist ui symlink escape is rejected', async () => {
  const ui = join(REPO, 'apps/studio/dist/ui');
  const link = join(ui, 'escape-link.css');
  try {
    symlinkSync('/etc/passwd', link);
    await withStudio(async (handle) => {
      const res = await fetch(`${handle.url}/escape-link.css`, { headers: { Host: `127.0.0.1:${handle.port}` } });
      assert.equal(res.status, 400);
    });
  } finally {
    rmSync(link, { force: true });
  }
});

test('option keys with equals are rejected', async () => {
  await withStudio(async (handle) => {
    const res = await mutate(handle, '/api/commands', { command: 'check', options: { 'only=x': true } });
    assert.equal(res.status, 400);
  });
});

test('malformed, null, and array JSON bodies return 400', async () => {
  await withStudio(async (handle) => {
    for (const body of ['{', 'null', '[]']) {
      const res = await fetch(`${handle.url}/api/commands`, {
        method: 'POST',
        headers: {
          Host: `127.0.0.1:${handle.port}`,
          Origin: handle.url,
          'Sec-Fetch-Site': 'same-origin',
          'X-Studio-CSRF': handle.csrf,
          'Content-Type': 'application/json',
        },
        body,
      });
      assert.equal(res.status, 400, body);
    }
  });
});

test('clean-state pack includes executable cli and rejects bad ports', async () => {
  const dist = join(REPO, 'apps/studio/dist');
  rmSync(dist, { recursive: true, force: true });
  const pack = spawn('npm', ['pack', '--dry-run', '--workspace', '@usesketchbook/studio'], { cwd: REPO, stdio: ['ignore', 'pipe', 'pipe'] });
  const output = await new Promise((resolve) => {
    let text = '';
    pack.stdout.on('data', (chunk) => {
      text += chunk;
    });
    pack.stderr.on('data', (chunk) => {
      text += chunk;
    });
    pack.on('close', () => resolve(text));
  });
  assert.equal(pack.exitCode, 0, String(output));
  assert.match(String(output), /dist\/cli\.js/);
  assert.equal(existsSync(join(dist, 'cli.js')), true);
  assert.ok(statSync(join(dist, 'cli.js')).mode & 0o111);
  chmodSync(join(dist, 'cli.js'), 0o755);

  for (const port of ['', 'nope', '1.5', '70000']) {
    const child = spawn(process.execPath, [join(dist, 'cli.js'), '--port', port, '--no-open', '--root', REPO], { stdio: ['ignore', 'pipe', 'pipe'] });
    const code = await new Promise((resolve) => child.on('close', resolve));
    assert.equal(code, 1, port);
  }

  const child = spawn(join(REPO, 'node_modules/.bin/sketchbook-studio'), ['--help'], { stdio: ['ignore', 'pipe', 'pipe'] });
  const help = await new Promise((resolve) => {
    let text = '';
    child.stdout.on('data', (chunk) => {
      text += chunk;
    });
    child.on('close', () => resolve(text));
  });
  assert.match(String(help), /Sketchbook Studio|127\.0\.0\.1|Usage/);
});
