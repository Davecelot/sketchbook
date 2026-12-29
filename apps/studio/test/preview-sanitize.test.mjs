import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { chromium } from '@playwright/test';
import { build } from 'esbuild';

test('preview refuses dangerous attributes, properties, and URL values', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'studio-preview-sanitize-'));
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
  const source = readFileSync(outfile, 'utf8');
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage();
  try {
    await page.goto('about:blank');
    const result = await page.evaluate(async (code) => {
      const mod = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      mod.setPreviewRuntime('sb', true);
      globalThis.customElements.define('sb-button', class extends globalThis.HTMLElement {});
      const host = globalThis.document.createElement('div');
      globalThis.document.body.append(host);
      mod.renderComponentPreview(host, 'sb-button', 'light', {
        examples: [{
          attrs: { href: 'javascript:alert(1)', src: 'data:text/html,hi', title: 'Safe', onclick: 'alert(1)', style: 'color:red', srcdoc: '<p>x</p>' },
          properties: { innerHTML: '<img src=x>', outerHTML: '<b>x</b>', style: 'color:red', title: 'Safe' },
          slot: '<Save>',
        }],
      });
      const node = host.querySelector('sb-button');
      return {
        href: node?.getAttribute('href'),
        src: node?.getAttribute('src'),
        title: node?.getAttribute('title'),
        onclick: node?.getAttribute('onclick'),
        style: node?.getAttribute('style'),
        srcdoc: node?.getAttribute('srcdoc'),
        html: node?.innerHTML,
        text: node?.textContent,
      };
    }, source);
    assert.equal(result.href, null);
    assert.equal(result.src, null);
    assert.equal(result.title, 'Safe');
    assert.equal(result.onclick, null);
    assert.equal(result.style, null);
    assert.equal(result.srcdoc, null);
    assert.equal(result.html, '&lt;Save&gt;');
    assert.equal(result.text, '<Save>');

    const urls = await page.evaluate(async (code) => {
      const mod = await import(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })));
      mod.setPreviewRuntime('sb', true);
      if (!globalThis.customElements.get('sb-button')) {
        globalThis.customElements.define('sb-button', class extends globalThis.HTMLElement {});
      }
      const read = (attrs, properties) => {
        const host = globalThis.document.createElement('div');
        globalThis.document.body.append(host);
        mod.renderComponentPreview(host, 'sb-button', 'light', { examples: [{ attrs, properties, slot: 'Go' }] });
        const node = host.querySelector('sb-button');
        return {
          href: node?.getAttribute('href') ?? null,
          snippet: mod.serializePreviewSnippet(host, 'sb-button'),
        };
      };
      return {
        tab: read({ href: 'java\tscript:alert(1)' }),
        control: read({ href: '\u0001javascript:alert(1)' }),
        array: read({}, { href: ['javascript:alert(1)'] }),
        http: read({ href: 'http://example.com/x' }),
        https: read({ href: 'https://example.com/x' }),
        mailto: read({ href: 'mailto:team@example.com' }),
        relative: read({ href: '/docs/start' }),
        hash: read({ href: '#preview' }),
      };
    }, source);
    assert.equal(urls.tab.href, null);
    assert.doesNotMatch(urls.tab.snippet, /javascript:/i);
    assert.equal(urls.control.href, null);
    assert.doesNotMatch(urls.control.snippet, /javascript:/i);
    assert.equal(urls.array.href, null);
    assert.doesNotMatch(urls.array.snippet, /javascript:/i);
    assert.equal(urls.http.href, 'http://example.com/x');
    assert.match(urls.http.snippet, /href="http:\/\/example.com\/x"/);
    assert.equal(urls.https.href, 'https://example.com/x');
    assert.equal(urls.mailto.href, 'mailto:team@example.com');
    assert.equal(urls.relative.href, '/docs/start');
    assert.equal(urls.hash.href, '#preview');
  } finally {
    await browser.close();
    rmSync(dir, { recursive: true, force: true });
  }
});
