import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { loadDecisions, parseInlineCode } from '../dist/index.js';
import { headers, REPO, withStudio } from './helpers.mjs';

function write(root, rel, body) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

function fixture() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-decisions-'));
  write(dir, 'harness.config.json', '{"prefix":"sb"}');
  write(dir, 'spec/registry.json', JSON.stringify({ components: [{ name: 'Button', tag: 'sb-button', path: 'spec/components/button', status: 'stable' }] }));
  write(
    dir,
    'spec/decisions/DECISIONS.md',
    [
      '# Decisions',
      '',
      '### SB-0002 · 2026-01-01 · Older decision',
      '**Status:** accepted',
      '**Decision:** Keep the first draft.',
      '',
      '### SB-0100 · 2026-06-01 · Button sizes',
      '**Status:** accepted',
      '**Decision:** Button uses size tokens. See `playwright/tests/button/button.behavior.spec.ts` and `spec/missing/nope.md`.',
      '**Why:** Shared control sizes.',
      '',
    ].join('\n'),
  );
  write(dir, 'spec/components/button/contract.json', JSON.stringify({ decisions: ['SB-0100'], tokens: {} }));
  write(dir, 'playwright/tests/button/button.behavior.spec.ts', 'test("SB-0100 button sizes", () => {});\n');
  return dir;
}

test('decisions sort newest first and attach real component and test links', () => {
  const dir = fixture();
  try {
    const decisions = loadDecisions(dir);
    assert.equal(decisions[0]?.id, 'SB-0100');
    assert.equal(decisions[1]?.id, 'SB-0002');
    const latest = decisions[0];
    assert.ok(latest.components.some((item) => item.slug === 'button'));
    assert.ok(latest.files.some((item) => item.path === 'playwright/tests/button/button.behavior.spec.ts' && item.reason === 'Referenced in decision'));
    assert.ok(latest.files.some((item) => item.path === 'spec/components/button/contract.json' && item.reason === 'Mentions SB-0100'));
    assert.equal(latest.files.some((item) => item.path === 'spec/missing/nope.md'), false);
    assert.equal(decisions[1]?.components.length, 0);
    assert.equal(decisions[1]?.files.length, 0);
    assert.equal(decisions[1]?.findings.length, 0);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('decision reader rejects missing and symlink-escaping paths', () => {
  const dir = fixture();
  try {
    write(
      dir,
      'spec/decisions/DECISIONS.md',
      '### SB-0200 · 2026-07-01 · Path checks\n**Decision:** Read `../outside.md` and `spec/components/button/escape.md`.\n',
    );
    write(dir, 'outside.md', 'secret');
    symlinkSync('/etc/passwd', join(dir, 'spec/components/button/escape.md'));
    const [entry] = loadDecisions(dir);
    assert.equal(entry.files.some((item) => item.path.includes('outside')), false);
    assert.equal(entry.files.some((item) => item.path.endsWith('escape.md')), false);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('live check findings match decision ids and linked components', () => {
  const dir = fixture();
  try {
    const decisions = loadDecisions(dir, {
      errors: [{ severity: 'error', check: 'C3', file: 'spec/components/button/contract.json', message: 'Button contract drift for SB-0100', fix: null }],
      warnings: [],
    });
    const latest = decisions.find((item) => item.id === 'SB-0100');
    assert.ok(latest?.findings.some((item) => item.label === 'Live from last check' && item.check === 'C3'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('component links ignore bare prose and honor explicit signals', () => {
  const dir = fixture();
  try {
    write(
      dir,
      'spec/registry.json',
      JSON.stringify({
        components: [
          { name: 'Button', tag: 'sb-button', path: 'spec/components/button', status: 'stable' },
          { name: 'Command', tag: 'sb-command', path: 'spec/components/command', status: 'stable' },
          { name: 'Table', tag: 'sb-table', path: 'spec/components/table', status: 'stable' },
        ],
      }),
    );
    write(dir, 'spec/components/command/contract.json', JSON.stringify({ tokens: {} }));
    write(dir, 'spec/components/table/contract.json', JSON.stringify({ tokens: {} }));
    write(
      dir,
      'spec/decisions/DECISIONS.md',
      [
        '### SB-0300 · 2026-08-01 · Measure uses a command',
        '**Decision:** Load Playwright only when the command runs.',
        '',
        '### SB-0301 · 2026-08-02 · Table path',
        '**Decision:** See `sb-table` and spec/components/button.',
        '',
        '### SB-0302 · 2026-08-03 · Migrate Table',
        '**Decision:** Promote the table contract.',
        '',
      ].join('\n'),
    );
    const decisions = loadDecisions(dir);
    const prose = decisions.find((item) => item.id === 'SB-0300');
    const explicit = decisions.find((item) => item.id === 'SB-0301');
    const migrate = decisions.find((item) => item.id === 'SB-0302');
    assert.equal(prose?.components.some((item) => item.slug === 'command'), false);
    assert.ok(explicit?.components.some((item) => item.slug === 'table'));
    assert.ok(explicit?.components.some((item) => item.slug === 'button'));
    assert.ok(migrate?.components.some((item) => item.slug === 'table'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('inline code parsing emits text and code parts without HTML injection', () => {
  const parts = parseInlineCode('Use `sketchbook measure` and `<img src=x onerror=alert(1)>`.');
  assert.deepEqual(parts, [
    { type: 'text', value: 'Use ' },
    { type: 'code', value: 'sketchbook measure' },
    { type: 'text', value: ' and ' },
    { type: 'code', value: '<img src=x onerror=alert(1)>' },
    { type: 'text', value: '.' },
  ]);
  assert.equal(parts.some((part) => part.value.includes('`')), false);
});

test('workspace decisions endpoint returns the full newest-first list', async () => {
  const local = loadDecisions(REPO);
  assert.ok(local.length > 12);
  assert.equal(local[0]?.id, 'SB-0172');
  await withStudio(async (handle) => {
    const workspace = await fetch(`${handle.url}/api/workspace`, { headers: headers(handle) });
    const body = await workspace.json();
    assert.equal(body.decisions.length, local.length);
    assert.equal(body.decisions[0].id, 'SB-0172');
    const res = await fetch(`${handle.url}/api/decisions`, { headers: headers(handle) });
    assert.equal(res.status, 200);
    const payload = await res.json();
    assert.equal(payload.decisions[0].id, 'SB-0172');
  });
});
