import { expect, test } from '@playwright/test';
import { acceptDialogs } from './helpers';

// OYUN Club has a pitch and two badminton courts. The desk adds a court, books it, sees the others stay free, and
// cannot remove it while it is booked.
test('the desk manages a venue court by court', async ({ page, isMobile }) => {
  acceptDialogs(page);
  await page.context().addCookies([{ name: 'oyun_consent', value: 'essential', domain: 'localhost', path: '/' }]);
  const id = `${isMobile ? 'M' : 'D'}${Date.now().toString().slice(-5)}`;
  const court = `Court ${id}`;

  await page.goto('/partner/courts');
  await expect(page.getByRole('heading', { name: 'Badminton court 1' })).toBeVisible();
  const add = page.locator('form').filter({ has: page.getByRole('button', { name: 'Add court' }) });
  await add.getByLabel('Court name').fill(court);
  await add.getByLabel('Sport').selectOption('Pickleball');
  await add.getByLabel(/Price an hour/).fill('250');
  await add.getByRole('button', { name: 'Add court' }).click();
  const card = page.getByRole('region', { name: court });
  await expect(card.getByText('₹250')).toBeVisible();

  // Tomorrow, so the test does not depend on the time of day
  await card.getByRole('link', { name: 'See slots' }).click();
  await expect(page.getByRole('link', { name: court })).toHaveAttribute('aria-current', 'page');
  await page.getByRole('list', { name: 'Pick a day' }).getByRole('listitem').nth(1).click();
  await expect(page).toHaveURL(/date=/);
  const booking = page.getByRole('link', { name: 'Add a booking at 10:00 AM' });
  await booking.click();
  const popup = page.getByRole('dialog', { name: 'New walk-in booking' });
  await popup.locator('label', { hasText: court }).click();
  await popup.getByLabel('Customer name').fill(`Guest ${id}`);
  await popup.getByLabel('Mobile number').fill('9876500020');
  await popup.getByRole('button', { name: 'Create walk-in booking' }).click();
  // The popup closes with the hour it came from; the confirmation and code stay on the page
  await expect(page.getByRole('status').getByText(new RegExp(`Walk-in booked.*${court}.*Code SA-`))).toBeVisible();
  await expect(popup).toHaveCount(0);

  // That court is taken at 10 AM; the venue still has others free
  await expect(page.getByRole('link', { name: new RegExp(`Guest ${id}`) })).toBeVisible();
  await expect(booking).toHaveCount(0);
  await page.getByRole('link', { name: 'All courts' }).click();
  await expect(booking).toBeVisible();

  await page.goto('/partner/courts');
  await card.getByRole('button', { name: 'Remove' }).click();
  await expect(card.getByRole('alert')).toContainText('is booked on');
});

test('no partner page is wider than the phone', async ({ page, isMobile }) => {
  test.skip(!isMobile, 'Phones only');
  test.setTimeout(120_000);
  for (const path of ['', '/bookings', '/calendar', '/check-in', '/slots', '/slots?view=week', '/pricing', '/offers', '/add-ons', '/payouts', '/analytics', '/turf', '/courts', '/staff', '/reviews', '/profile']) {
    await page.goto(`/partner${path}`);
    await expect(page.locator('main h1').first(), path).toBeVisible();
    // A page that is too wide makes the phone zoom out, so measure against the screen, not the window
    expect(await page.evaluate(() => document.documentElement.scrollWidth - screen.width), path).toBeLessThanOrEqual(1);
  }
});
