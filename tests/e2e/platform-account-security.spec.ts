import { expect, test } from '@playwright/test';
import { createHmac, randomUUID } from 'node:crypto';

function currentTotp(base32: string): string {
  const alphabet = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
  const bytes: number[] = [];
  let accumulator = 0;
  let available = 0;
  for (const char of base32.toUpperCase().replace(/=+$/, '')) {
    const value = alphabet.indexOf(char);
    if (value < 0) throw new Error('Invalid authenticator key format');
    accumulator = (accumulator << 5) | value;
    available += 5;
    if (available >= 8) {
      available -= 8;
      bytes.push((accumulator >>> available) & 255);
    }
  }
  if (!bytes.length) throw new Error('Missing authenticator key');
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac('sha1', Buffer.from(bytes)).update(counter).digest();
  const offset = digest[digest.length - 1] & 15;
  return ((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).toString().padStart(6, '0');
}

test('a local authenticator enrollment hides recovery codes until verified and supports browser recovery sign-in', async ({ page }) => {
  const origin = 'http://127.0.0.1:3002';
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  await page.goto('/signup');
  await page.getByLabel('Full name').fill('Synthetic platform account');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await page.waitForURL('**/dashboard');
  await page.goto('/dashboard/account-security');
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
  await page.getByLabel('Confirm password to begin').fill(password);
  await page.getByRole('button', { name: 'Set up authenticator' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toHaveCount(0);
  const key = page.locator('#totp-secret');
  await expect(key).toBeVisible();
  await page.getByLabel(/Enter the current 6-digit authenticator code/).fill(currentTotp(await key.innerText()));
  await page.getByRole('button', { name: 'Verify code and show recovery codes' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible();
  const recovery = await page.locator('.ub-recovery-codes code').first().innerText();

  const signOut = await page.request.post('/api/auth/sign-out', { data: {}, headers: { origin } });
  expect(signOut.ok(), 'signout must end the session').toBeTruthy();
  await page.goto('/login');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Verify it’s you' })).toBeVisible();
  expect((await page.request.get('/api/v1/me')).status(), 'session must require a second factor').toBe(401);
  await page.getByRole('button', { name: 'Use a recovery code', exact: true }).click();
  await page.getByLabel('Recovery code').fill(recovery);
  await page.getByRole('button', { name: 'Verify code', exact: true }).click();
  await page.waitForURL('**/dashboard');
  const profile = await page.request.get('/api/v1/me');
  expect(profile.status(), 'expected a full session after browser recovery').toBe(200);
  expect((await profile.json()).twoFactorEnabled).toBe(true);
});
