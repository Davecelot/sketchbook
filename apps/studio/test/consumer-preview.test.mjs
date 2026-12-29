import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
import { resolveWorkspaceBundle, sanitizeWorkspaceFontsCss, workspacePreviewAssets } from '../dist/index.js';
import { headers, REPO, withStudio } from './helpers.mjs';

function write(root, rel, body) {
  const full = join(root, rel);
  mkdirSync(join(full, '..'), { recursive: true });
  writeFileSync(full, body);
}

function civicWorkspace() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-civic-'));
  write(dir, 'harness.config.json', JSON.stringify({ prefix: 'civic' }));
  write(dir, 'brand.config.json', JSON.stringify({ name: 'civic' }));
  write(dir, 'spec/registry.json', JSON.stringify({
    components: [{ name: 'Button', status: 'ready', tag: 'civic-button', path: 'spec/components/button' }],
  }));
  write(dir, 'spec/components/button/contract.json', JSON.stringify({
    tag: 'civic-button',
    status: 'ready',
    version: '1.0.0',
    props: { variant: { type: 'variant', default: 'primary', values: ['primary', 'secondary'] } },
  }));
  write(dir, 'generated/css/tokens.css', ':root { --civic-color-background: #fff; --civic-color-foreground: #111; }\n');
  write(dir, 'generated/css/fonts.css', '@import url("https://fonts.googleapis.com/css2?family=IBM+Plex+Sans");\n@font-face { font-family: Civic; src: url("./civic.woff2"); }\n');
  write(dir, 'generated/css/civic.woff2', 'font');
  write(dir, 'package.json', JSON.stringify({
    name: '@example/civic-ds',
    exports: { './bundle': './dist/sketchbook.js' },
    module: './dist/index.js',
    main: './dist/index.js',
  }));
  write(dir, 'dist/sketchbook.js', 'customElements.define("civic-button", class extends HTMLElement {});\n');
  return dir;
}

test('Studio chrome always serves bundled --sb-* tokens and workspace tokens separately', async () => {
  const dir = civicWorkspace();
  try {
    await withStudio(async (handle) => {
      const chrome = await fetch(`${handle.url}/tokens.css`, { headers: headers(handle) });
      const chromeCss = await chrome.text();
      assert.equal(chrome.status, 200);
      assert.match(chromeCss, /--sb-color-background/);
      assert.doesNotMatch(chromeCss, /--civic-color-background/);

      const workspace = await fetch(`${handle.url}/workspace/tokens.css`, { headers: headers(handle) });
      const workspaceCss = await workspace.text();
      assert.equal(workspace.status, 200);
      assert.match(workspaceCss, /--civic-color-background/);
      assert.doesNotMatch(workspaceCss, /--sb-color-background/);

      const html = await fetch(`${handle.url}/`, { headers: headers(handle) });
      const page = await html.text();
      assert.match(page, /href="\/tokens.css"/);
      assert.match(page, /href="\/workspace\/tokens.css"/);
      assert.match(page, /href="\/workspace\/fonts.css"/);

      const api = await fetch(`${handle.url}/api/workspace`, { headers: headers(handle) });
      const body = await api.json();
      assert.equal(body.prefix, 'civic');
      assert.equal(body.preview.bundle, '/workspace/bundle.js');
      assert.equal(body.preview.built, true);
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('workspace bundle, fonts, and path containment stay inside the workspace', async () => {
  const dir = civicWorkspace();
  try {
    assert.equal(resolveWorkspaceBundle(dir), 'dist/sketchbook.js');
    const assets = workspacePreviewAssets(dir, 'civic');
    assert.equal(assets.built, true);
    const sanitized = sanitizeWorkspaceFontsCss(dir, '@import url("https://fonts.googleapis.com/css2?family=IBM+Plex+Sans:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap");\n@font-face{src:url("./civic.woff2")}');
    assert.doesNotMatch(sanitized, /fonts\.googleapis\.com|wght@400/);
    assert.match(sanitized, /\/workspace\/font\/generated\/css\/civic\.woff2/);
    write(dir, 'generated/fonts/civic.woff2', 'font');
    const relative = sanitizeWorkspaceFontsCss(dir, '@font-face{src:url("../fonts/civic.woff2")}');
    assert.match(relative, /\/workspace\/font\/generated\/fonts\/civic\.woff2/);
    const sneaky = sanitizeWorkspaceFontsCss(dir, '@im/**/port url("https://evil.example/x.css");\n@import url("\\68 ttps://evil.example/y.css");\n@font-face{src:image-set(url("https://evil.example/z.woff2") 1x, url("./civic.woff2") 2x)}');
    assert.doesNotMatch(sneaky, /evil\.example|https:/);
    assert.match(sneaky, /\/workspace\/font\/generated\/css\/civic\.woff2/);
    const escapedImport = sanitizeWorkspaceFontsCss(dir, '@\\69mport "https://evil.example/escaped.css";\n@font-face{src:url("./civic.woff2")}');
    assert.doesNotMatch(escapedImport, /evil\.example|https:/);
    const imageSetString = sanitizeWorkspaceFontsCss(dir, '@font-face{src:image-set(url("./civic.woff2") 1x, "https://evil.example/after.woff2" 2x)}');
    assert.doesNotMatch(imageSetString, /evil\.example|https:/);
    assert.match(imageSetString, /\/workspace\/font\/generated\/css\/civic\.woff2/);
    const clamped = sanitizeWorkspaceFontsCss(dir, '@font-face{src:url("./civic.woff2")}\n/* \\110000 */');
    assert.match(clamped, /\/workspace\/font\/generated\/css\/civic\.woff2/);

    await withStudio(async (handle) => {
      const bundle = await fetch(`${handle.url}/workspace/bundle.js`, { headers: headers(handle) });
      assert.equal(bundle.status, 200);
      assert.match(await bundle.text(), /civic-button/);

      const fonts = await fetch(`${handle.url}/workspace/fonts.css`, { headers: headers(handle) });
      const fontCss = await fonts.text();
      assert.equal(fonts.status, 200);
      assert.doesNotMatch(fontCss, /fonts\.googleapis\.com/);
      assert.match(fontCss, /\/workspace\/font\//);
      write(dir, 'generated/css/fonts.css', '@font-face{src:url("./civic.woff2")}\n.x{content:"\\110000"}\n');
      const clampedFonts = await fetch(`${handle.url}/workspace/fonts.css`, { headers: headers(handle) });
      assert.equal(clampedFonts.status, 200);
      const clampedFont = await fetch(`${handle.url}/workspace/font/generated/css/civic.woff2`, { headers: headers(handle) });
      assert.equal(clampedFont.status, 200);

      const font = await fetch(`${handle.url}/workspace/font/generated/css/civic.woff2`, { headers: headers(handle) });
      assert.equal(font.status, 200);
      write(dir, 'generated/css/secret.woff2', 'nope');
      const hidden = await fetch(`${handle.url}/workspace/font/generated/css/secret.woff2`, { headers: headers(handle) });
      assert.equal(hidden.status, 404);

      const traversal = await fetch(`${handle.url}/workspace/font/../../etc/passwd`, { headers: headers(handle) });
      assert.equal(traversal.status, 404);

      const csp = bundle.headers.get('content-security-policy') ?? '';
      assert.match(csp, /default-src 'self'/);
      assert.doesNotMatch(csp, /fonts\.googleapis\.com|https:/);
    }, { root: dir });

    rmSync(join(dir, 'dist', 'sketchbook.js'));
    symlinkSync('/etc/passwd', join(dir, 'dist', 'escape.js'));
    write(dir, 'package.json', JSON.stringify({ exports: { './bundle': './dist/escape.js' } }));
    assert.equal(resolveWorkspaceBundle(dir), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('component API fills default preview examples without writing the contract', async () => {
  const dir = civicWorkspace();
  try {
    await withStudio(async (handle) => {
      const res = await fetch(`${handle.url}/api/components/Button`, { headers: headers(handle) });
      const body = await res.json();
      assert.equal(res.status, 200);
      assert.ok(Array.isArray(body.contract.examples) && body.contract.examples.length);
      assert.equal(body.contract.examples[0].attrs.variant, 'primary');
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('unbuilt consumer workspace keeps copy markup and reports a build message', async () => {
  const dir = civicWorkspace();
  rmSync(join(dir, 'dist'), { recursive: true, force: true });
  try {
    await withStudio(async (handle) => {
      const api = await fetch(`${handle.url}/api/workspace`, { headers: headers(handle) });
      const body = await api.json();
      assert.equal(body.preview.built, false);
      assert.equal(body.preview.bundle, null);
      const missing = await fetch(`${handle.url}/workspace/bundle.js`, { headers: headers(handle) });
      assert.equal(missing.status, 404);
    }, { root: dir });
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

async function loadPreview() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-preview-dyn-'));
  const outfile = join(dir, 'component-preview.mjs');
  await build({
    entryPoints: [new URL('../src/ui/component-preview.ts', import.meta.url).pathname],
    outfile,
    bundle: true,
    platform: 'neutral',
    format: 'esm',
    target: 'es2022',
    logLevel: 'silent',
  });
  const mod = await import(pathToFileURL(outfile).href);
  return { dir, mod };
}

test('preview recipes and snippets follow the workspace prefix', async () => {
  const { dir, mod } = await loadPreview();
  try {
    mod.setPreviewRuntime('civic', false);
    assert.equal(mod.fallbackPreviewSnippet('civic-button', { variant: 'secondary' }, 'Save'), '<civic-button variant="secondary">Save</civic-button>');
    assert.equal(mod.fallbackPreviewSnippet('sb-button', {}, 'Save'), '');
    const host = {
      querySelector() { return null; },
    };
    assert.equal(mod.serializePreviewSnippet(host, 'civic-button', { attrs: { variant: 'primary' }, slot: 'Continue' }), '<civic-button variant="primary">Continue</civic-button>');
    mod.setPreviewRuntime('sb', true);
    assert.match(mod.fallbackPreviewSnippet('sb-button', {}, 'Button'), /^<sb-button>/);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('Sketchbook workspace still serves --sb-* chrome tokens', async () => {
  await withStudio(async (handle) => {
    const chrome = await fetch(`${handle.url}/tokens.css`, { headers: headers(handle) });
    assert.match(await chrome.text(), /--sb-color-background/);
    const html = await (await fetch(`${handle.url}/`, { headers: headers(handle) })).text();
    assert.match(html, /href="\/tokens.css"/);
  }, { root: REPO });
});
