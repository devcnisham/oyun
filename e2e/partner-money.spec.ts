import { expect, test } from '@playwright/test';
import { acceptDialogs } from './helpers';

// The desk takes a walk-in who has not paid yet, finds it again, and marks it paid.
test('an unpaid walk-in shows what is due, can be found by search, and is marked paid', async ({ page, isMobile }) => {
  acceptDialogs(page);
  await page.context().addCookies([{ name: 'oyun_consent', value: 'essential', domain: 'localhost', path: '/' }]);
  const name = `Desk ${Date.now().toString().slice(-6)}`;

  await page.goto('/partner');
  await page.getByRole('link', { name: '+ Walk-in Booking' }).click();
  const popup = page.getByRole('dialog', { name: 'New walk-in booking' });
  await expect(popup).toBeVisible();
  // A late-night run may have no free hour left today
  const firstHour = popup.locator('label', { hasText: '₹' }).first();
  test.skip(!(await firstHour.waitFor({ timeout: 10_000 }).then(() => true, () => false)), 'No free hour left today');

  await popup.getByLabel('Customer name').fill(name);
  await popup.getByLabel('Mobile number').fill('9876500010');
  await firstHour.click();
  await popup.locator('label', { hasText: 'Unpaid' }).click();
  await popup.getByRole('button', { name: 'Create walk-in booking' }).click();
  await expect(popup.getByText(/not paid yet/i)).toBeVisible();
  await popup.getByRole('button', { name: 'Close', exact: true }).click();

  // On Home the booking says what is owed
  await page.goto('/partner');
  const row = page.locator('[class*=scheduleRow]').filter({ hasText: name });
  await expect(row.getByText(/to collect/)).toBeVisible();

  // The top bar search finds it by name
  if (!isMobile) {
    await page.locator('header').getByRole('searchbox', { name: 'Search bookings by name, phone or code' }).fill(name);
    await expect(page.getByRole('link', { name: new RegExp(name) })).toBeVisible();
  }

  // The desk takes the money
  await row.getByRole('button', { name: 'Mark paid' }).click();
  await expect(row.getByText(/Paid$/)).toBeVisible();
  await expect(row.getByRole('button', { name: 'Mark paid' })).toHaveCount(0);

  // The row opens as a ticket with the booking code
  await row.locator('button[aria-haspopup=dialog]').click();
  const ticket = page.getByRole('dialog', { name: `Booking for ${name}` });
  await expect(ticket.getByText(/^SA-/)).toBeVisible();
  await ticket.getByRole('button', { name: 'Close' }).click();
  await expect(ticket).toHaveCount(0);
});

test('the menu groups pages, stays open until clicked again, and Settings opens as a popup', async ({ page, isMobile }) => {
  test.skip(isMobile, 'The grouped sidebar is for computers; phones use the tab bar');
  await page.context().addCookies([{ name: 'oyun_consent', value: 'essential', domain: 'localhost', path: '/' }]);
  await page.goto('/partner');
  const side = page.locator('aside');
  await expect(side.getByRole('link', { name: 'Calendar' })).toHaveCount(0);

  await side.getByRole('link', { name: 'Bookings' }).click();
  await expect(page).toHaveURL(/\/partner\/bookings/);
  await expect(side.getByRole('link', { name: 'Calendar' })).toBeVisible();

  // Another section opens without closing the first; clicking the page you are on closes it
  await side.getByRole('link', { name: 'Slots' }).click();
  await expect(page).toHaveURL(/\/partner\/slots/);
  await expect(side.getByRole('link', { name: 'Pricing' })).toBeVisible();
  await expect(side.getByRole('link', { name: 'Calendar' })).toBeVisible();
  await side.getByRole('link', { name: 'Slots' }).click();
  await expect(side.getByRole('link', { name: 'Pricing' })).toHaveCount(0);

  // Settings is in the account menu and opens over the page
  await page.getByRole('button', { name: /Account menu/ }).click();
  await page.locator('#account-menu').getByRole('link', { name: 'Settings' }).click();
  const settings = page.getByRole('dialog', { name: 'Settings' });
  await expect(settings).toBeVisible();
  await settings.getByRole('button', { name: 'Close settings' }).click();
  await expect(settings).toHaveCount(0);
});
