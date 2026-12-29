import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from '@playwright/test';
import { withStudio } from './helpers.mjs';

test('preview checkbox keeps focus after Space and click toggles', async () => {
  await withStudio(async (handle) => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await page.goto(handle.url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      await page.waitForTimeout(1200);
      await page.locator('[data-view="components"]').locator('visible=true').first().click();
      await page.waitForTimeout(400);
      const show = page.locator('[data-show-ready]');
      if (await show.count()) await show.click();
      await page.waitForTimeout(300);
      await page.locator('sb-table-row[data-open="Button"]').click();
      await page.waitForSelector('#preview-snippet');
      const box = page.locator('.preview-control input[type="checkbox"][data-control="disabled"]');
      await box.waitFor();
      await box.focus();
      await page.keyboard.press('Space');
      await page.waitForFunction(() => {
        const field = globalThis.document.querySelector('.preview-control input[type="checkbox"][data-control="disabled"]');
        return field === globalThis.document.activeElement;
      });
      assert.equal(await box.isChecked(), true);
      assert.match((await page.locator('#preview-snippet').textContent()) ?? '', /\bdisabled\b/);
      await box.click();
      await page.waitForFunction(() => {
        const field = globalThis.document.querySelector('.preview-control input[type="checkbox"][data-control="disabled"]');
        return field === globalThis.document.activeElement;
      });
      assert.equal(await box.isChecked(), false);
    } finally {
      await browser.close();
    }
  });
});

test('editing the Input label does not steal focus from the next control', async () => {
  await withStudio(async (handle) => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await page.goto(handle.url, { waitUntil: 'domcontentloaded' });
      await page.waitForSelector('h1');
      await page.waitForTimeout(1200);
      await page.locator('[data-view="components"]').locator('visible=true').first().click();
      await page.waitForTimeout(400);
      const show = page.locator('[data-show-ready]');
      if (await show.count()) await show.click();
      await page.waitForTimeout(300);
      await page.locator('sb-table-row[data-open="Input"]').click();
      await page.waitForSelector('#preview-snippet');
      const label = page.locator('.preview-control input[type="text"][data-control="label"]');
      const next = page.locator('.preview-control input[type="text"][data-control="placeholder"], .preview-control input[type="text"][data-control="description"]').first();
      await label.waitFor();
      await next.waitFor();
      await label.click();
      await label.fill('Email address');
      await page.keyboard.press('Tab');
      await page.waitForFunction(() => {
        const active = globalThis.document.activeElement;
        return active instanceof globalThis.HTMLInputElement && active.dataset.control !== 'label';
      });
      assert.equal(await label.evaluate((field) => field === field.ownerDocument.activeElement), false);
    } finally {
      await browser.close();
    }
  });
});
