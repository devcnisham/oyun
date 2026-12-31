import { expect, test } from '@playwright/test';

// The page visitors and search engines see at www.oyun.co.in/
test('landing page names what it offers and its real venues', async ({ page }) => {
  await page.goto('/landing');
  await expect(page).toHaveTitle('OYUN Turf Booking in Mangalore | Football & Box Cricket');
  await expect(page.getByRole('heading', { level: 1 })).toHaveAccessibleName(/Find your pitch\.\s*Play your way\./i);
  expect(await page.locator('meta[name="description"]').getAttribute('content')).toContain('turfs and courts in Mangalore');

  // The sliding row names every venue, a few at a time. Names only: tapping one must not open anything
  const venues = page.getByRole('group', { name: 'Turfs and courts' });
  const names = venues.locator('span > span');
  await expect(names.filter({ visible: true }).first()).toBeVisible();
  await expect(venues.locator('a, button')).toHaveCount(0);

  const schema = (await page.locator('script[type="application/ld+json"]').allTextContents()).flatMap((t) => [JSON.parse(t)].flat());
  expect(schema.map((s) => s['@type'])).toEqual(expect.arrayContaining(['Organization', 'WebSite', 'ItemList']));
  // Structured data lists exactly the venues a visitor can see
  const list = schema.find((s) => s['@type'] === 'ItemList');
  expect(list.itemListElement).toHaveLength(await names.count());
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});
