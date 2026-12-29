import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { terminalShellEnv } from '../dist/index.js';

test('terminal shell env uses a neutral PS1 with no ANSI color codes', () => {
  const env = terminalShellEnv('/tmp');
  assert.equal(env.PS1, 'sketchbook $ ');
  assert.equal(env.PROMPT_COMMAND, '');
  assert.equal((env.PS1 ?? '').includes(String.fromCharCode(27)), false);
  assert.equal(/\[[0-9;]*m/.test(env.PS1 ?? ''), false);
});

test('studio UI helpers cover palette focus, live search, and preview width', () => {
  const main = readFileSync(new URL('../src/ui/main.ts', import.meta.url), 'utf8');
  const preview = readFileSync(new URL('../src/ui/component-preview.ts', import.meta.url), 'utf8');
  const terminal = readFileSync(new URL('../src/ui/terminal-view.ts', import.meta.url), 'utf8');
  const css = readFileSync(new URL('../src/ui/styles.css', import.meta.url), 'utf8');
  assert.match(main, /function focusPaletteInput/);
  assert.match(main, /state\.showReady \|\| Boolean\(state\.query\.trim\(\)\)/);
  assert.match(main, /on\(document\.getElementById\('component-search'\), 'input'/);
  assert.match(preview, /data-block/);
  assert.doesNotMatch(preview, /const RECIPES/);
  assert.match(preview, /Add a preview example to this contract/);
  assert.match(css, /sb-alert, sb-accordion, sb-card, sb-table, sb-empty, sb-progress, sb-tabs, sb-breadcrumb, sb-pagination/);
  assert.match(css, /sb-sidebar-menu-button::part\(button\):focus-visible/);
  assert.match(css, /padding-bottom: 64px/);
  assert.match(terminal, /state\.session && state\.status\?\.mode !== 'pty'/);
  assert.match(terminal, /terminal-closed/);
  assert.match(terminal, /Start/);
});
