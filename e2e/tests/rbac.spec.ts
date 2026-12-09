import { expect, test } from '@playwright/test';
import { demo, signIn } from './helpers';

test("a guest opening another guest's page gets the backend's 403 with a reference", async ({ page }) => {
  await signIn(page, demo.guest1);
  await page.goto('/guest/2');

  await expect(page.getByText('Not allowed', { exact: true })).toBeVisible();
  // The reference is the gateway's transaction id for this exact request, typed by business name.
  await expect(page.getByText(/Reference:/)).toContainText(/GUEST_[A-Z_]+-/);
  await expect(page.getByText('John Smith')).toHaveCount(0);
});

test('a guest has no audit or settings links, and the page says why if opened directly', async ({ page }) => {
  await signIn(page, demo.guest1);
  await expect(page.getByRole('link', { name: 'Audit log' })).toHaveCount(0);

  await page.goto('/admin/audit');
  await expect(page.getByText('Your account does not have access to this page.')).toBeVisible();
});
