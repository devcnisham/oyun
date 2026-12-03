import { expect, test } from '@playwright/test';
import { acceptDialogs } from './helpers';

// On the e2e dev server the dashboards skip their login, and the partner is the operations account.
test('a reset password forces a new one, and the reset shows in the activity log', async ({ page }) => {
  acceptDialogs(page);
  await page.goto('/admin/partners');
  const reset = page.locator('form', { has: page.locator('input[value="partner_oyun"]') }).getByRole('button', { name: 'Reset password' });
  await reset.click();
  const message = page.getByRole('status').filter({ hasText: 'New password for' });
  await expect(message).toBeVisible();
  const temporary = (await message.innerText()).split(': ').pop()!.trim();

  await page.goto('/partner/bookings');
  await expect(page).toHaveURL(/\/partner\/change-password$/);
  await expect(page.getByRole('heading', { name: 'Set your own password' })).toBeVisible();

  await page.getByLabel('Temporary password').fill(temporary);
  await page.getByLabel('New password', { exact: true }).fill('my-own-long-password');
  await page.getByLabel('Repeat new password').fill('my-own-long-password');
  await page.getByRole('button', { name: 'Change password' }).click();
  await expect(page).toHaveURL(/\/partner$/);

  await page.goto('/admin/activity');
  await expect(page.getByRole('heading', { name: 'Activity log' })).toBeVisible();
  await expect(page.getByRole('cell', { name: 'Reset partner password' }).first()).toBeVisible();
  await expect(page.locator('body')).not.toContainText(temporary);
});
