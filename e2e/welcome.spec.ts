import { expect, test } from '@playwright/test';

test.beforeEach(async ({ page }) => {
  await page.context().addCookies([{ name: 'oyun_consent', value: 'essential', domain: 'localhost', path: '/' }]);
});

test('booking guide is available by direct link with keyboard support', async ({ page }) => {
  await page.goto('/booking');
  await expect(page.getByText('New to OYUN?', { exact: true })).toHaveCount(0);
  await page.goto('/booking?guide=1');
  const dialog = page.getByRole('dialog', { name: 'Find your venue' });
  await expect(dialog).toBeVisible();
  await dialog.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Pick your time', exact: true })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.goto('/booking?guide=1');
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await page.getByRole('button', { name: 'Next', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Keep your ticket', exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Start playing', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
});

test('landing introduces the service without replacing the booking home', async ({ page }) => {
  await page.goto('/landing');
  await expect(page.getByRole('heading', { level: 1, name: /PLAY\s*BEYOND/ })).toBeVisible();
  expect(new URL((await page.locator('link[rel="canonical"]').getAttribute('href'))!).pathname).toBe('/');
  await expect(page.getByText('Launching soon')).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.screenshot({ path: test.info().outputPath('landing.png') });
  await page.getByRole('link', { name: 'Book venue', exact: true }).first().click();
  const intro = page.getByRole('dialog', { name: 'Welcome to OYUN' });
  await expect(intro).toBeVisible();
  await intro.getByRole('link', { name: 'Skip for now' }).click();
  await expect(page).toHaveURL(/\/booking$/);
});

test('owner introduction leads to the working listing form without fabricated statistics', async ({ page }) => {
  await page.goto('/list-turf');
  await expect(page.getByRole('heading', { name: 'Your ground. Their next great game.' })).toBeVisible();
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.screenshot({ path: test.info().outputPath('owner.png') });
  await expect(page.getByText('2,000+')).toHaveCount(0);
  await page.getByRole('link', { name: 'List your venue', exact: true }).first().click();
  await expect(page.getByLabel('Full Name *', { exact: true })).toBeInViewport();
  await page.getByRole('button', { name: 'Continue', exact: true }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Please check these fields' })).toBeVisible();
  await expect(page.locator('#ownerName')).toBeFocused();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});


test('public pages load and refresh without the startup splash', async ({ page }) => {
  for (const route of ['/landing', '/booking', '/list-turf']) {
    const response = await page.goto(route);
    expect(response?.status()).toBe(200);
    await expect(page.locator('[data-startup-splash]')).toHaveCount(0);
    await page.reload();
    await expect(page.locator('[data-startup-splash]')).toHaveCount(0);
  }
});

test('mobile booking home stays stable after hydration', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'The mobile layout is also the production Lighthouse performance target.');
  await page.addInitScript(() => {
    const state = window as unknown as Window & { oyunLayoutShift: number };
    state.oyunLayoutShift = 0;
    new PerformanceObserver(list => {
      for (const entry of list.getEntries()) {
        const shift = entry as PerformanceEntry & { hadRecentInput: boolean; value: number };
        if (!shift.hadRecentInput) state.oyunLayoutShift += shift.value;
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });
  await page.goto('/booking');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await expect(page.locator('[data-startup-splash]')).toHaveCount(0);
  await page.waitForTimeout(750);
  expect(await page.evaluate(() => (window as unknown as Window & { oyunLayoutShift: number }).oyunLayoutShift)).toBeLessThan(.05);
});
