import { expect, test } from '@playwright/test';
import { TURF } from './helpers';

// The page visitors and search engines see at www.oyun.co.in/
test('landing page names what it offers and links to real venues', async ({ page }) => {
  await page.goto('/landing');
  await expect(page).toHaveTitle('OYUN Turf Booking in Mangalore | Football & Box Cricket');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Find your pitch\.\s*Play your way\./i);
  expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('turfs and courts in Mangalore');

  // The sliding name row holds a link to every venue; only a few are on screen at a time
  const venues = page.getByRole('navigation', { name: 'Turfs and courts' });
  await expect(venues.locator(`a[href="/arenas/${TURF}"]`)).toBeAttached();
  await expect(venues.locator('a:visible').first()).toBeVisible();

  const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((t) => [JSON.parse(t)].flat());
  expect(schema.map((s) => s['@type'])).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'ItemList']));
  // Structured data lists exactly the venues a visitor can see
  const list = schema.find((s) => s['@type'] === 'ItemList');
  expect(list.itemListElement).toHaveLength(await venues.locator('a[href^="/arenas/"]').count());
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
