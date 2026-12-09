import { expect, test } from '@playwright/test';
import { demo, freshStayStart, isoInDays, signIn } from './helpers';

test('a guest searches, books, changes the dates and cancels', async ({ page }) => {
  const start = freshStayStart();
  await signIn(page, demo.guest1);

  // Search: real availability with live pricing from pricing-service and fx-service.
  await page.getByLabel('Check-in').fill(isoInDays(start));
  await page.getByLabel('Check-out').fill(isoInDays(start + 2));
  await page.getByLabel('Room type').selectOption('STANDARD');
  await page.getByRole('button', { name: 'Search' }).click();
  await expect(page.getByText(/\d+ rooms available/)).toBeVisible();

  // Book the first free room.
  await page.getByRole('button', { name: 'Book' }).first().click();
  await expect(page).toHaveURL(/\/booking\/\d+$/);
  await expect(page.getByText('Booking confirmed!')).toBeVisible();
  await expect(page.getByRole('main').getByText('Dana Levi')).toBeVisible();
  await expect(page.getByText('(2 nights)')).toBeVisible();
  await expect(page.getByText('Confirmed', { exact: true })).toBeVisible();
  const bookingUrl = page.url();

  // Change dates: one more night.
  await page.getByRole('button', { name: 'Change dates' }).click();
  await page.getByLabel('Check-in').fill(isoInDays(start + 1));
  await page.getByLabel('Check-out').fill(isoInDays(start + 4));
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByText('Booking updated.')).toBeVisible();
  await expect(page.getByText('(3 nights)')).toBeVisible();

  // The change is stored, not just shown: reload and read it back from the backend.
  await page.goto(bookingUrl);
  await expect(page.getByText('(3 nights)')).toBeVisible();

  // Cancel: asks first, then a soft cancel that keeps the booking visible.
  await page.getByRole('button', { name: 'Cancel booking' }).click();
  await page.getByRole('button', { name: 'Yes, cancel it' }).click();
  await expect(page.getByText('Booking cancelled.')).toBeVisible();
  await expect(page.getByText('Cancelled', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Change dates' })).toHaveCount(0);

  // The guest dashboard lists it as cancelled.
  await page.getByRole('link', { name: 'Guest dashboard' }).click();
  const id = bookingUrl.split('/').pop();
  const row = page.getByRole('link', { name: new RegExp(`^#${id} `) });
  await expect(row).toContainText('Cancelled');
});
