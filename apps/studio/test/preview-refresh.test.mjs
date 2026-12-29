import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from '@playwright/test';
import { withStudio } from './helpers.mjs';

async function waitForCheck(page) {
  await page.waitForFunction(() => {
    const text = globalThis.document.querySelector('.last-check')?.textContent ?? '';
    return /last check \d/.test(text);
  }, null, { timeout: 20000 });
}

test('mobile sidebar stays open across the startup check refresh', async () => {
  await withStudio(async (handle) => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 390, height: 844 } });
    try {
      await page.goto(handle.url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('sb-sidebar-trigger');
      await page.locator('sb-sidebar-trigger').click();
      await page.waitForFunction(() => globalThis.document.querySelector('sb-sidebar')?.shadowRoot?.querySelector('dialog')?.open === true);
      await waitForCheck(page);
      await page.waitForTimeout(800);
      const open = await page.evaluate(() => globalThis.document.querySelector('sb-sidebar')?.shadowRoot?.querySelector('dialog')?.open === true);
      assert.equal(open, true);
    } finally {
      await browser.close();
    }
  });
});

test('command palette keeps typed text across the startup check refresh', async () => {
  await withStudio(async (handle) => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await page.goto(handle.url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      await page.keyboard.press('Control+K');
      const input = page.locator('#palette sb-command-input input');
      await input.waitFor();
      await input.click();
      await page.keyboard.type('button', { delay: 40 });
      await waitForCheck(page);
      await page.waitForTimeout(400);
      const value = await page.evaluate(() => globalThis.document.querySelector('#palette sb-command-input')?.shadowRoot?.querySelector('input')?.value ?? '');
      const open = await page.evaluate(() => globalThis.document.getElementById('palette')?.open === true);
      assert.equal(open, true);
      assert.equal(value, 'button');
    } finally {
      await browser.close();
    }
  });
});
