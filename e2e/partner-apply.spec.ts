import { expect, test } from '@playwright/test';

// The application must only be sent when the owner presses Submit, and must keep what they typed.
test('an owner is walked through the form and sends it once, on purpose', async ({ page }) => {
  await page.context().addCookies([{ name: 'oyun_consent', value: 'essential', domain: 'localhost', path: '/' }]);
  await page.goto('/lets-partner');
  await page.getByRole('button', { name: 'Become a partner' }).click();
  const form = page.locator('#list-form');
  const next = page.locator('#form-next');

  // A mistake is explained under its own field
  await next.click();
  await expect(form.locator('#ownerPhone')).toHaveAccessibleDescription(/10-digit/);
  await form.locator('#ownerName').fill('Owner Apply');
  await form.locator('#ownerPhone').fill('9876500077');
  await form.locator('#ownerEmail').fill(`apply-${Date.now()}@example.com`);
  // Return on the keyboard moves to the next step
  await form.locator('#ownerEmail').press('Enter');
  await expect(page.getByRole('heading', { name: /Step 2 of 4/ })).toBeFocused();

  await form.locator('#turfName').fill(`Apply Arena ${Date.now().toString(36)}`);
  await form.locator('#area').selectOption('Other');
  await next.click();
  await expect(page.getByLabel('Which area?')).toBeFocused();
  await page.getByLabel('Which area?').fill('Kulai');
  await form.locator('#size').selectOption({ index: 1 });
  await form.locator('#address').fill('Near the main road, Mangalore 575019');
  await form.locator('#surface').selectOption({ index: 1 });
  await page.getByRole('button', { name: 'Parking' }).click();
  await expect(page.getByRole('button', { name: 'Parking' })).toHaveAttribute('aria-pressed', 'true');
  await next.click();

  await form.locator('#weekdayPrice').fill('700');
  await form.locator('#eveningPrice').fill('1000');
  await form.locator('#weekendPrice').fill('1200');
  await expect(form.getByText('₹1,498')).toBeVisible();
  // The close button is still in reach at the end of a step
  await expect(page.getByRole('button', { name: 'Close form' })).toBeInViewport();
  await page.waitForTimeout(4200);
  await next.click();

  // Continue opened the last step and sent nothing
  await expect(page.getByRole('heading', { name: /Step 4 of 4/ })).toBeVisible();
  await expect(form.getByRole('alert')).toHaveCount(0);
  await expect(form.getByText('Kulai')).toBeVisible();
  await form.locator('#description').fill('Two courts with lights, parking and drinking water.');
  await page.locator('#form-submit').click();
  await expect(page.getByRole('heading', { name: 'We have your application' })).toBeFocused();
  await expect(page.getByText(/Reference: PA-[0-9A-F]{8}/)).toBeVisible();
});
