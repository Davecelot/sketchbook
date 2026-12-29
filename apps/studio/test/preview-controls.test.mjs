import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';

async function loadPreview() {
  const dir = mkdtempSync(join(tmpdir(), 'studio-preview-'));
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

function attrList(map) {
  return [...map.entries()].map(([name, value]) => ({ name, value }));
}

function fakeNode(tag, init = {}) {
  const attrs = new Map(Object.entries(init.attrs ?? {}));
  const node = {
    tagName: tag.toUpperCase(),
    children: init.children ?? [],
    textContent: init.text ?? '',
    innerHTML: init.innerHTML ?? init.text ?? '',
    get attributes() {
      return attrList(attrs);
    },
    getAttribute(name) {
      return attrs.has(name) ? attrs.get(name) : null;
    },
    setAttribute(name, value) {
      attrs.set(name, value);
    },
    removeAttribute(name) {
      attrs.delete(name);
    },
  };
  return node;
}

function fakeHost(node) {
  return {
    querySelector(selector) {
      return node && selector === node.tagName.toLowerCase() ? node : null;
    },
  };
}

test('applyPreviewControls updates attributes, booleans, and slot text in place', async () => {
  const { dir, mod } = await loadPreview();
  try {
    mod.setPreviewRuntime('sb', true);
    const node = fakeNode('sb-button', { text: 'Button' });
    const host = fakeHost(node);
    mod.applyPreviewControls(host, 'sb-button', { variant: 'secondary', disabled: 'true', leadingIcon: 'plus' }, 'Save');
    assert.equal(node.getAttribute('variant'), 'secondary');
    assert.equal(node.getAttribute('disabled'), '');
    assert.equal(node.getAttribute('leading-icon'), 'plus');
    assert.equal(node.textContent, 'Save');
    mod.applyPreviewControls(host, 'sb-button', { disabled: 'false', variant: '' }, undefined);
    assert.equal(node.getAttribute('disabled'), null);
    assert.equal(node.getAttribute('variant'), null);
    assert.equal(node.textContent, 'Save');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('applyPreviewControls preserves nested children and blocks unsafe tags or attributes', async () => {
  const { dir, mod } = await loadPreview();
  try {
    const nested = fakeNode('sb-button', { text: 'Keep', children: [{ tag: 'span' }], innerHTML: '<span>Keep</span>' });
    nested.textContent = 'Keep';
    mod.applyPreviewControls(fakeHost(nested), 'sb-button', { variant: 'ghost' }, 'Replaced');
    assert.equal(nested.getAttribute('variant'), 'ghost');
    assert.equal(nested.textContent, 'Keep');
    assert.equal(nested.children.length, 1);

    const blocked = fakeNode('div', { text: 'Nope' });
    mod.setPreviewRuntime('sb', true);
    mod.applyPreviewControls(fakeHost(blocked), 'div', { variant: 'secondary' }, 'Save');
    assert.equal(blocked.getAttribute('variant'), null);
    assert.equal(blocked.textContent, 'Nope');

    const safe = fakeNode('sb-button', { text: 'Button' });
    mod.applyPreviewControls(fakeHost(safe), 'sb-button', { onclick: 'alert(1)', 'ONCLICK': 'x', 'bad name': 'x', '1bad': 'x' }, undefined);
    assert.equal(safe.getAttribute('onclick'), null);
    assert.equal(safe.getAttribute('bad name'), null);
    assert.equal(safe.getAttribute('1bad'), null);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});

test('serializePreviewSnippet writes the live preview node as HTML', async () => {
  const { dir, mod } = await loadPreview();
  try {
    mod.setPreviewRuntime('sb', true);
    const node = fakeNode('sb-button', { text: 'Save', attrs: { variant: 'secondary', disabled: '' } });
    const html = mod.serializePreviewSnippet(fakeHost(node), 'sb-button');
    assert.equal(html, '<sb-button variant="secondary" disabled>Save</sb-button>');
    assert.equal(mod.serializePreviewSnippet(fakeHost(node), 'div'), '');
    const unsafe = fakeNode('sb-button', { text: '<img src=x>', attrs: { title: 'A&B"C' } });
    assert.equal(mod.serializePreviewSnippet(fakeHost(unsafe), 'sb-button'), '<sb-button title="A&amp;B&quot;C">&lt;img src=x&gt;</sb-button>');
    assert.equal(
      mod.fallbackPreviewSnippet('sb-button', { href: 'javascript:alert(1)', onclick: 'alert(1)' }, '<Save>'),
      '<sb-button>&lt;Save&gt;</sb-button>',
    );
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
