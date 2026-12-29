import assert from 'node:assert/strict';
import test from 'node:test';
import { chromium } from '@playwright/test';
import { withStudio } from './helpers.mjs';

async function openComponents(page) {
  await page.locator('[data-view="components"]').locator('visible=true').first().click();
  await page.waitForTimeout(300);
  const show = page.locator('[data-show-ready]');
  if (await show.count()) await show.click();
}

test('palette add command shows the add prompt', async () => {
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
      await page.keyboard.type('add');
      await page.locator('#palette sb-command-item[value="cmd:add"]').click();
      await page.waitForSelector('#add-name');
      assert.equal(await page.locator('#add-name').count(), 1);
    } finally {
      await browser.close();
    }
  });
});

test('apply changes sends one request after repeated re-renders', async () => {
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
      await page.keyboard.type('generate');
      await page.locator('#palette sb-command-item[value="cmd:generate"]').click();
      await page.waitForSelector('#apply-changes');
      for (let i = 0; i < 6; i += 1) {
        await page.evaluate((theme) => globalThis.document.documentElement.setAttribute('data-theme', theme), i % 2 ? 'dark' : 'light');
        await page.waitForTimeout(50);
      }
      let applies = 0;
      page.on('request', (request) => {
        if (request.url().includes('/api/apply')) applies += 1;
      });
      await page.locator('#apply-changes').click();
      await page.waitForTimeout(500);
      assert.equal(applies, 1);
    } finally {
      await browser.close();
    }
  });
});

test('only skeleton gets the empty preview placeholder size', async () => {
  await withStudio(async (handle) => {
    const browser = await chromium.launch({ headless: true });
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
    try {
      await page.goto(handle.url, { waitUntil: 'domcontentloaded' });
      await openComponents(page);
      await page.locator('sb-table-row[data-open="Skeleton"]').click();
      await page.waitForSelector('#component-preview sb-skeleton');
      const skeleton = await page.locator('#component-preview sb-skeleton').boundingBox();
      assert.ok(skeleton && skeleton.width >= 150 && skeleton.height >= 20 && skeleton.height <= 32);
      await page.locator('#close-drawer').click();
      await page.locator('sb-table-row[data-open="Textarea"]').click();
      await page.waitForSelector('#component-preview sb-textarea');
      const textarea = await page.locator('#component-preview sb-textarea').boundingBox();
      assert.ok(textarea && textarea.height > 40);
      const stage = await page.locator('#component-preview').boundingBox();
      assert.ok(stage && textarea && textarea.y + textarea.height <= stage.y + stage.height - 16);
    } finally {
      await browser.close();
    }
  });
});
