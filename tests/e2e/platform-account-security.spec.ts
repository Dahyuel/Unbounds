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
  page.on('response', response => {
    const target = new URL(response.url());
    if (target.origin === origin && /^\/api\/(auth\/(sign-up|sign-in|sign-out|two-factor)|v1\/me)/.test(target.pathname)) {
      console.log(`Browser auth HTTP ${response.status()} ${target.pathname}`);
    }
  });
  page.on('pageerror', error => console.log('Browser error class:', error.name));
  const email = randomUUID() + '@example.test';
  const password = randomUUID();
  await page.goto('/signup', { waitUntil: 'domcontentloaded' });
  console.log('MFA browser stage: signup loaded');
  await expect(page.getByRole('button', { name: 'Create account', exact: true })).toBeEnabled();
  await page.getByLabel('Full name').fill('Synthetic platform account');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Create account', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/, { timeout: 15_000 });
  console.log('MFA browser stage: dashboard authenticated');
  await page.goto('/dashboard/account-security', { waitUntil: 'domcontentloaded' });
  console.log('MFA browser stage: enrollment page loaded');
  await expect(page.getByRole('heading', { name: 'Account security' })).toBeVisible();
  await page.getByLabel('Confirm password to begin').fill(password);
  await page.getByRole('button', { name: 'Set up authenticator' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toHaveCount(0);
  const key = page.locator('#totp-secret');
  await expect(key).toBeVisible();
  console.log('MFA browser stage: manual key shown');
  await page.getByLabel(/Enter the current 6-digit authenticator code/).fill(currentTotp(await key.innerText()));
  await page.getByRole('button', { name: 'Verify code and show recovery codes' }).click();
  await expect(page.getByRole('heading', { name: 'Save your recovery codes' })).toBeVisible();
  const recovery = await page.locator('.ub-recovery-codes code').first().innerText();
  console.log('MFA browser stage: recovery codes shown after verification');

  const signOut = await page.request.post('/api/auth/sign-out', { data: {}, headers: { origin } });
  expect(signOut.ok(), 'signout must end the session').toBeTruthy();
  await page.goto('/login', { waitUntil: 'domcontentloaded' });
  console.log('MFA browser stage: login loaded');
  await expect(page.getByRole('button', { name: 'Sign In', exact: true })).toBeEnabled();
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign In', exact: true }).click();
  await expect(page.getByRole('heading', { name: 'Verify it’s you' })).toBeVisible();
  expect((await page.request.get('/api/v1/me')).status(), 'session must require a second factor').toBe(401);
  await page.getByRole('button', { name: 'Use a recovery code', exact: true }).click();
  await page.getByLabel('Recovery code').fill(recovery);
  await page.getByRole('button', { name: 'Verify code', exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard(?:[/?#]|$)/, { timeout: 15_000 });
  console.log('MFA browser stage: dashboard authenticated');
  const profile = await page.request.get('/api/v1/me');
  expect(profile.status(), 'expected a full session after browser recovery').toBe(200);
  expect((await profile.json()).twoFactorEnabled).toBe(true);
});
