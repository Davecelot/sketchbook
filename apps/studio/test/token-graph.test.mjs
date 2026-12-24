import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { buildTokenGraph } from '../dist/index.js';
import { headers, REPO, withStudio } from './helpers.mjs';

function write(root, rel, body) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

function fixture(tokens) {
  const dir = mkdtempSync(join(tmpdir(), 'studio-tokens-'));
  write(dir, 'harness.config.json', '{"prefix":"sb"}');
  write(dir, 'spec/tokens/foundation/color.tokens.json', JSON.stringify(tokens.foundation ?? { color: { white: { $value: '#FFFFFF' }, brand: { 600: { $value: '#874F1B' } }, neutral: { 950: { $value: '#0A0A0A' } } } }));
  write(dir, 'spec/tokens/semantic/base.tokens.json', JSON.stringify(tokens.base ?? { font: { size: { control: { $value: '{font.size.sm}' } } }, fontMissing: true }));
  write(dir, 'spec/tokens/semantic/light.tokens.json', JSON.stringify(tokens.light ?? { color: { background: { $value: '{color.white}' }, primary: { $value: '{color.brand.600}' }, foreground: { $value: '{color.neutral.950}' } } }));
  write(dir, 'spec/tokens/semantic/dark.tokens.json', JSON.stringify(tokens.dark ?? { color: { background: { $value: '{color.neutral.950}' }, primary: { $value: '{color.brand.600}' }, foreground: { $value: '{color.white}' } } }));
  if (tokens.component) write(dir, 'spec/components/button/contract.json', JSON.stringify({ tokens: tokens.component }));
  if (tokens.css) write(dir, 'generated/css/tokens.css', tokens.css);
  if (tokens.styles) write(dir, 'src/components/button/Button.styles.ts', tokens.styles);
  return dir;
}

test('single-hop and multi-hop alias resolution', () => {
  const dir = fixture({
    component: { 'button.default.bg': '{color.primary}' },
  });
  try {
    const graph = buildTokenGraph(dir);
    const primary = graph.nodes.find((node) => node.id === 'color.primary');
    const button = graph.nodes.find((node) => node.id === 'button.default.bg');
    assert.equal(primary?.resolved.light, '#874F1B');
    assert.equal(button?.resolved.light, '#874F1B');
    assert.ok(button?.upstream.includes('color.primary'));
    assert.ok(primary?.upstream.includes('color.brand.600'));
    assert.ok(graph.edges.some((edge) => edge.from === 'color.primary' && edge.to === 'button.default.bg' && edge.kind === 'alias'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('light and dark mode overrides resolve independently', () => {
  const dir = fixture({});
  try {
    const graph = buildTokenGraph(dir);
    const background = graph.nodes.find((node) => node.id === 'color.background');
    assert.equal(background?.raw.light, '{color.white}');
    assert.equal(background?.raw.dark, '{color.neutral.950}');
    assert.equal(background?.resolved.light, '#FFFFFF');
    assert.equal(background?.resolved.dark, '#0A0A0A');
    assert.ok(graph.edges.some((edge) => edge.to === 'color.background' && edge.mode === 'light' && edge.from === 'color.white'));
    assert.ok(graph.edges.some((edge) => edge.to === 'color.background' && edge.mode === 'dark' && edge.from === 'color.neutral.950'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('component usage extraction reads contract aliases and CSS var references', () => {
  const dir = fixture({
    component: { 'button.default.bg': '{color.primary}' },
    css: ':root {\n  --sb-button-default-bg: var(--sb-color-primary);\n  --sb-color-primary: var(--sb-color-brand-600);\n}\n',
    styles: 'background: var(--sb-button-default-bg);\ncolor: var(--sb-color-primary-foreground);\n',
  });
  try {
    const graph = buildTokenGraph(dir);
    const button = graph.nodes.find((node) => node.id === 'button.default.bg');
    assert.equal(button?.tier, 'component');
    assert.equal(button?.raw.base, '{color.primary}');
    assert.ok(graph.edges.some((edge) => edge.kind === 'usage' && edge.from === 'button.default.bg' && edge.to === 'usage:button'));
    assert.ok(graph.nodes.some((node) => node.id === 'usage:button' && node.tier === 'component'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('two-node and three-node cycles terminate and report cycle paths', () => {
  const two = fixture({
    light: { color: { a: { $value: '{color.b}' }, b: { $value: '{color.a}' } } },
    dark: { color: { a: { $value: '{color.b}' }, b: { $value: '{color.a}' } } },
  });
  const three = fixture({
    light: { color: { a: { $value: '{color.b}' }, b: { $value: '{color.c}' }, c: { $value: '{color.a}' } } },
    dark: { color: { a: { $value: '{color.b}' }, b: { $value: '{color.c}' }, c: { $value: '{color.a}' } } },
  });
  try {
    const graphTwo = buildTokenGraph(two);
    const graphThree = buildTokenGraph(three);
    assert.ok(graphTwo.summary.cycles.some((path) => path.includes('color.a') && path.includes('color.b')));
    assert.ok(graphTwo.nodes.find((node) => node.id === 'color.a')?.issues.includes('cycle'));
    assert.ok(graphThree.summary.cycles.some((path) => path.includes('color.a') && path.includes('color.b') && path.includes('color.c')));
    assert.equal(graphThree.nodes.find((node) => node.id === 'color.c')?.resolved.light, null);
  } finally {
    rmSync(two, { recursive: true, force: true });
    rmSync(three, { recursive: true, force: true });
  }
});

test('unresolved refs are reported without throwing', () => {
  const dir = fixture({
    light: { color: { background: { $value: '{color.missing}' } } },
  });
  try {
    const graph = buildTokenGraph(dir);
    assert.ok(graph.summary.unresolved.some((item) => item.ref === 'color.missing'));
    assert.ok(graph.nodes.find((node) => node.id === 'color.background')?.issues.includes('unresolved'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('token graph skips escaping, dangling, directory, and absolute symlinks', () => {
  const dir = fixture({});
  try {
    mkdirSync(join(dir, 'outside'));
    writeFileSync(join(dir, 'outside', 'secret.tokens.json'), '{"color":{"leak":{"$value":"#FF0000"}}}');
    symlinkSync('/etc/passwd', join(dir, 'spec/tokens/foundation/escape.tokens.json'));
    symlinkSync('/tmp/does-not-exist-studio-token', join(dir, 'spec/tokens/foundation/dangling.tokens.json'));
    symlinkSync('/etc', join(dir, 'spec/tokens/foundation/escape-dir'));
    symlinkSync(join(dir, 'spec/tokens/foundation/color.tokens.json'), join(dir, 'spec/tokens/foundation/abs.tokens.json'));
    const graph = buildTokenGraph(dir);
    assert.equal(graph.nodes.some((node) => node.id === 'color.leak'), false);
    assert.ok(graph.nodes.some((node) => node.id === 'color.white'));
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('diamond alias graphs resolve through memoization', () => {
  const foundation = { color: { leaf: { $value: '#111111' }, z: { $value: '' } } };
  const light = { color: { n0: { $value: '{color.leaf}' } } };
  for (let i = 1; i <= 30; i += 1) {
    light.color[`a${i}`] = { $value: `{color.n${i - 1}}` };
    light.color[`b${i}`] = { $value: `{color.n${i - 1}}` };
    light.color[`n${i}`] = { $value: `{color.a${i}}{color.b${i}}{color.z}` };
  }
  const dir = fixture({ foundation, light, dark: light, base: {} });
  try {
    const started = Date.now();
    const graph = buildTokenGraph(dir);
    assert.ok(Date.now() - started < 2000);
    assert.ok(graph.nodes.some((node) => node.id === 'color.n30'));
    const leaf = graph.nodes.find((node) => node.id === 'color.n0');
    assert.equal(leaf?.resolved.light, '#111111');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('real workspace graph is deterministic and upstream/downstream stay symmetric', async () => {
  const first = buildTokenGraph(REPO);
  const second = buildTokenGraph(REPO);
  assert.deepEqual(first.summary.tiers, second.summary.tiers);
  assert.equal(first.summary.edges, second.summary.edges);
  assert.deepEqual(first.nodes.map((node) => node.id), second.nodes.map((node) => node.id));
  assert.ok(first.summary.tiers.foundation > 0);
  assert.ok(first.summary.tiers.semantic > 0);
  assert.ok(first.summary.tiers.component > 0);
  const byId = new Map(first.nodes.map((node) => [node.id, node]));
  for (const node of first.nodes) {
    for (const up of node.upstream) {
      assert.ok(byId.get(up)?.downstream.includes(node.id), `${up} -> ${node.id}`);
    }
    for (const down of node.downstream) {
      assert.ok(byId.get(down)?.upstream.includes(node.id), `${node.id} -> ${down}`);
    }
  }
  const button = first.nodes.find((node) => node.id === 'button.default.bg');
  assert.ok(button?.upstream.includes('color.primary'));
  const primary = first.nodes.find((node) => node.id === 'color.primary');
  assert.ok(primary?.upstream.includes('color.brand.600') || primary?.upstream.includes('color.brand.400'));

  await withStudio(async (handle) => {
    const res = await fetch(`${handle.url}/api/tokens/graph`, { headers: headers(handle) });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.summary.nodes, first.summary.nodes);
    assert.ok(Array.isArray(body.edges));
    assert.ok(body.summary.categories.includes('color'));
  });
});
