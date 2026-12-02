// Use next start: development does not exercise production prefetching.
import assert from 'node:assert/strict';
import { chromium, devices } from '@playwright/test';
const baseURL = process.argv[2] ?? 'http://localhost:3000';
const browser = await chromium.launch();
try {
  for (const [name, device] of [['desktop', devices['Desktop Chrome']], ['mobile', devices['Pixel 7']]]) {
    const context = await browser.newContext({ ...device, baseURL });
    const page = await context.newPage();
    const prefetches = new Set();
    const heroes = [];
    page.on('request', request => {
      if (request.headers()['next-router-prefetch'] === '1') prefetches.add(new URL(request.url()).pathname);
      if (new URL(request.url()).pathname.startsWith('/landing/night-football')) heroes.push(request.url());
    });
    await page.goto('/');
    await page.locator('[data-marketing-landing]').waitFor();
    await page.locator('[data-startup-splash]').waitFor({ state: 'hidden' });
    await page.waitForLoadState('networkidle');
    assert.deepEqual([...prefetches], [], `${name}: no routes prefetched before interaction`);
    assert.equal(heroes.length, 1);
    assert.match(heroes[0], /\.(avif|webp)$/);
    assert.ok(await page.locator('picture img').evaluate(img => img.complete && img.naturalWidth > 0));
    await page.getByRole('link', { name: 'Book venue', exact: true }).first().click();
    const dialog = page.getByRole('dialog', { name: 'Welcome to OYUN' });
    await dialog.waitFor();
    await dialog.getByRole('link', { name: 'Skip for now' }).click();
    await page.waitForURL('**/booking');
    console.log(`${name}: no eager route prefetch, one responsive hero, booking works`);
    await context.close();
  }
} finally { await browser.close(); }
