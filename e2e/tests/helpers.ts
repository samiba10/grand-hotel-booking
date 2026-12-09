import { expect, type Page } from '@playwright/test';

export const demo = {
  guest1: { username: 'guest1', password: 'Guest123!' },
  admin: { username: 'admin', password: 'Admin123!' },
} as const;

export async function signIn(page: Page, user: { username: string; password: string }) {
  await page.goto('/login');
  await page.getByLabel('Username').fill(user.username);
  await page.getByLabel('Password').fill(user.password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page).toHaveURL(/\/search$/);
}

/** yyyy-MM-dd, `days` from today (UTC). */
export function isoInDays(days: number): string {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/**
 * A start date far enough ahead and random enough that reruns against the same database
 * (local `make up`) do not collide with stays booked by earlier runs.
 */
export function freshStayStart(): number {
  return 400 + Math.floor(Math.random() * 3000);
}
