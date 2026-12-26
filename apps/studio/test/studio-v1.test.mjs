import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import {
  capHistoryOutput,
  clampPan,
  documentedDriftNotes,
  driftNotesLabel,
  HISTORY_OUTPUT_CAP,
  isComponentName,
  loadDecisions,
  loadWorkspace,
  parseStudioArgs,
  readStudioFile,
  safeHistory,
} from '../dist/index.js';
import { headers, mutate, REPO, withStudio } from './helpers.mjs';

function write(root, rel, body) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

test('workspace reports a non-project folder and documented drift notes', async () => {
  const empty = mkdtempSync(join(tmpdir(), 'studio-empty-'));
  try {
    const missing = loadWorkspace(empty, { errors: [], warnings: [], at: null, exitCode: null });
    assert.equal(missing.project, false);
    assert.equal(missing.components.length, 0);
    assert.equal('drift' in missing.health, false);
    await withStudio(async (handle) => {
      const res = await fetch(`${handle.url}/api/workspace`, { headers: headers(handle) });
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.equal(body.project, false);
    }, { root: empty });
  } finally {
    rmSync(empty, { recursive: true, force: true });
  }

  const present = loadWorkspace(REPO, { errors: [], warnings: [], at: null, exitCode: null });
  assert.equal(present.project, true);
  const button = present.components.find((row) => row.name === 'Button');
  assert.ok(button);
  assert.equal(button.driftNotes, documentedDriftNotes({ realizations: { web: { drift: Array.from({ length: button.driftNotes }) } } }));
  assert.equal(button.parity, driftNotesLabel(button.driftNotes));
  assert.notEqual(button.parity, 'drift');
});

test('add prompt validation accepts real names and rejects unsafe ones', () => {
  assert.equal(isComponentName('Date Picker'), true);
  assert.equal(isComponentName('Button'), true);
  assert.equal(isComponentName(''), false);
  assert.equal(isComponentName('9bad'), false);
  assert.equal(isComponentName('../etc'), false);
  assert.equal(isComponentName('Studio Probe'), true);
});

test('component detail endpoint returns contract props and evidence checks', async () => {
  await withStudio(async (handle) => {
    const res = await fetch(`${handle.url}/api/components/Button`, { headers: headers(handle) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.entry.name, 'Button');
    assert.ok(body.contract.props.variant);
    assert.ok(body.contract.states.disabled);
    assert.ok(body.contract.tokens['button.default.bg']);
    assert.ok(Array.isArray(body.evidence.green.passing));
    const bad = await fetch(`${handle.url}/api/components/${encodeURIComponent('../etc')}`, { headers: headers(handle) });
    assert.equal(bad.status, 400);
    const malformed = await fetch(`${handle.url}/api/components/%E0%A4%A`, { headers: headers(handle) });
    assert.equal(malformed.status, 400);
  });
});

test('token file preview uses contained reads and rejects escapes', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-token-file-'));
  try {
    write(dir, 'harness.config.json', '{"prefix":"sb"}');
    write(dir, 'spec/tokens/semantic/base.tokens.json', '{"space":{"1":{"$value":"4px"}}}');
    write(dir, 'secret.txt', 'nope');
    const ok = readStudioFile(dir, 'spec/tokens/semantic/base.tokens.json');
    assert.equal(ok?.text.includes('4px'), true);
    assert.equal(readStudioFile(dir, '../secret.txt'), null);
    assert.equal(readStudioFile(dir, 'secret.txt'), null);
    symlinkSync('/etc/passwd', join(dir, 'spec/tokens/semantic/escape.tokens.json'));
    assert.equal(readStudioFile(dir, 'spec/tokens/semantic/escape.tokens.json'), null);
    await withStudio(async (handle) => {
      const good = await fetch(`${handle.url}/api/tokens/file?path=${encodeURIComponent('spec/tokens/semantic/base.tokens.json')}`, { headers: headers(handle) });
      assert.equal(good.status, 200);
      const payload = await good.json();
      assert.match(payload.text, /4px/);
      const escaped = await fetch(`${handle.url}/api/tokens/file?path=${encodeURIComponent('spec/tokens/semantic/escape.tokens.json')}`, { headers: headers(handle) });
      assert.equal(escaped.status, 404);
      const outside = await fetch(`${handle.url}/api/tokens/file?path=${encodeURIComponent('../secret.txt')}`, { headers: headers(handle) });
      assert.equal(outside.status, 404);
    }, { root: dir });
    write(dir, 'package.json', '{"private":true}');
    write(dir, 'spec/tokens/semantic/leak.tokens.json', '{"space":{"1":{"$value":"4px"}}}');
    rmSync(join(dir, 'spec/tokens/semantic/leak.tokens.json'));
    symlinkSync(join(dir, 'package.json'), join(dir, 'spec/tokens/semantic/leak.tokens.json'));
    assert.equal(readStudioFile(dir, 'spec/tokens/semantic/leak.tokens.json'), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('safeHistory keeps capped command output', () => {
  const long = 'x'.repeat(HISTORY_OUTPUT_CAP + 40);
  assert.equal(capHistoryOutput(long).length, HISTORY_OUTPUT_CAP);
  const item = safeHistory({
    id: '1',
    command: { command: 'check', args: [] },
    status: 'done',
    result: { exitCode: 0, stdout: long, stderr: 'warn' },
    durationMs: 12,
  });
  assert.equal(item.output.length, HISTORY_OUTPUT_CAP);
  assert.equal(item.command, 'check');
});

test('standalone CLI accepts --open and --json', async () => {
  const opened = parseStudioArgs(['--open', '--no-open']);
  assert.equal(opened.open, false);
  const json = parseStudioArgs(['--json', '--open']);
  assert.equal(json.json, true);
  assert.equal(json.open, true);

  const child = spawn(process.execPath, [join(REPO, 'apps/studio/dist/cli.js'), '--json', '--no-open', '--port', '0', '--root', REPO], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const line = await new Promise((resolve, reject) => {
    let text = '';
    const timer = setTimeout(() => reject(new Error('studio json timeout')), 8000);
    child.stdout.on('data', (chunk) => {
      text += chunk;
      if (text.includes('\n')) {
        clearTimeout(timer);
        resolve(text.trim().split('\n')[0]);
      }
    });
    child.on('error', reject);
  });
  child.kill('SIGTERM');
  const payload = JSON.parse(String(line));
  assert.equal(payload.host, '127.0.0.1');
  assert.equal(typeof payload.port, 'number');
  assert.match(payload.url, /^http:\/\/127\.0\.0\.1:\d+$/);
  assert.equal(payload.root, REPO);
});

test('decisions ignore headings inside fences and refresh when content changes in place', () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-decisions-v1-'));
  try {
    write(dir, 'harness.config.json', '{"prefix":"sb"}');
    write(dir, 'spec/registry.json', '{"components":[]}');
    write(
      dir,
      'spec/decisions/DECISIONS.md',
      [
        '### SB-0700 · 2026-10-01 · Fence stays inside',
        '**Decision:** Keep the sample.',
        '```md',
        '# Not a heading',
        '### SB-0701 · 2026-10-02 · Fake split',
        '```',
        '**Why:** The fence must not end the entry.',
        '',
      ].join('\n'),
    );
    const first = loadDecisions(dir);
    assert.equal(first.length, 1);
    assert.equal(first[0]?.id, 'SB-0700');
    assert.match(first[0]?.body ?? '', /Fake split/);
    assert.match(first[0]?.rationale ?? '', /fence must not end/);
    writeFileSync(
      join(dir, 'spec/decisions/DECISIONS.md'),
      '### SB-0702 · 2026-10-03 · Rewritten\n**Decision:** Replace the log.\n',
    );
    const second = loadDecisions(dir);
    assert.equal(second[0]?.id, 'SB-0702');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('literal token values honor the resolved character cap', async () => {
  const { buildTokenGraph } = await import('../dist/index.js');
  const dir = mkdtempSync(join(tmpdir(), 'studio-literal-cap-'));
  try {
    write(dir, 'harness.config.json', '{"prefix":"sb"}');
    write(dir, 'spec/tokens/foundation/color.tokens.json', JSON.stringify({ color: { huge: { $value: 'a'.repeat(70_000) } } }));
    write(dir, 'spec/tokens/semantic/base.tokens.json', '{}');
    write(dir, 'spec/tokens/semantic/light.tokens.json', '{}');
    write(dir, 'spec/tokens/semantic/dark.tokens.json', '{}');
    const graph = buildTokenGraph(dir);
    const huge = graph.nodes.find((node) => node.id === 'color.huge');
    assert.equal(huge?.resolved.light, null);
    assert.ok(huge?.issues.includes('unresolved'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('clampPan keeps the graph reachable', () => {
  const far = clampPan(-10_000, -10_000, 800, 600, 1);
  assert.ok(far.panX > -800);
  assert.ok(far.panY > -600);
  assert.ok(far.panX >= 64 - 800);
  const near = clampPan(400, 400, 800, 600, 1);
  assert.equal(near.panX, 64);
  assert.equal(near.panY, 64);
});

test('favicon and add preview accept a prompted name', async () => {
  await withStudio(async (handle) => {
    const icon = await fetch(`${handle.url}/favicon.ico`, { headers: headers(handle) });
    assert.ok(icon.status === 200 || icon.status === 204);
    const preview = await mutate(handle, '/api/preview', { command: 'add', args: ['Date Picker'], options: { blank: true } });
    assert.equal(preview.status, 200);
    const body = await preview.json();
    assert.ok(body.files.some((file) => String(file).includes('date-picker')));
    const bad = await mutate(handle, '/api/preview', { command: 'add', args: ['../etc'], options: { blank: true } });
    assert.equal(bad.status, 400);
  });
});
