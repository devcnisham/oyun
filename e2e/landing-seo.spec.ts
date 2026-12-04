import { expect, test } from '@playwright/test';
import { TURF } from './helpers';

// The page visitors and search engines see at www.oyun.co.in/
test('landing page names what it offers and links to real venues', async ({ page }) => {
  await page.goto('/landing');
  await expect(page).toHaveTitle('OYUN Turf Booking in Mangalore | Football & Box Cricket');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Turf booking in Mangalore\s*PLAY\s*BEYOND\./i);
  expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('turfs and courts in Mangalore');

  const venues = page.getByRole('region', { name: 'Turfs and courts in Mangalore' });
  await expect(venues.locator(`a[href="/arenas/${TURF}"]`)).toBeVisible();
  await expect(venues.locator('a[href^="/turfs/"]').first()).toBeVisible();
  await expect(venues.locator('a[href="/sports/football"]')).toBeVisible();

  const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((t) => [JSON.parse(t)].flat());
  expect(schema.map((s) => s['@type'])).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'ItemList']));
  // Structured data lists exactly the venues a visitor can see
  const list = schema.find((s) => s['@type'] === 'ItemList');
  expect(list.itemListElement).toHaveLength(await venues.locator('a[href^="/arenas/"]').count());
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
