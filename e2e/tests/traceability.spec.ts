import { expect, test } from '@playwright/test';
import { demo, freshStayStart, isoInDays, signIn } from './helpers';

test("an admin follows a guest's session end to end in the audit log", async ({ browser }) => {
  // Guest: book something in their own browser.
  const guestContext = await browser.newContext();
  const guest = await guestContext.newPage();
  await signIn(guest, demo.guest1);
  const start = freshStayStart();
  await guest.getByLabel('Check-in').fill(isoInDays(start));
  await guest.getByLabel('Check-out').fill(isoInDays(start + 1));
  await guest.getByRole('button', { name: 'Search' }).click();
  await guest.getByRole('button', { name: 'Book' }).first().click();
  await expect(guest.getByText('Booking confirmed!')).toBeVisible();
  const bookingId = guest.url().split('/').pop();

  // The session id the gateway issued and the SDK echoes on every request (ping-pong).
  const sessionId = await guest.evaluate(() => localStorage.getItem('gh.sessionId'));
  expect(sessionId).toBeTruthy();
  await guestContext.close();

  // Admin: a different browser, filtering the audit log by that session.
  const adminContext = await browser.newContext();
  const admin = await adminContext.newPage();
  await signIn(admin, demo.admin);
  await admin.getByRole('link', { name: 'Audit log' }).click();
  await admin.getByLabel('Session id').fill(sessionId!);
  await admin.getByRole('button', { name: 'Filter' }).click();

  const created = admin.getByRole('row').filter({ hasText: 'BOOKING_CREATED' }).filter({ hasText: `Booking ${bookingId}` });
  await expect(created).toHaveCount(1);
  await expect(created).toContainText('guest1');

  // Following that row's transaction id narrows the log to the one request that created the booking.
  const txButton = created.getByRole('button');
  const txId = (await txButton.textContent())!.trim();
  expect(txId).toMatch(/^BOOKING_CREATE-/);
  await txButton.click();
  await expect(admin.getByLabel('Transaction id')).toHaveValue(txId);
  await expect(async () => {
    const ids = await admin.locator('tbody tr button').allTextContents();
    expect(ids.length).toBeGreaterThan(0);
    expect(new Set(ids.map((s) => s.trim()))).toEqual(new Set([txId]));
  }).toPass();
  await adminContext.close();
});
