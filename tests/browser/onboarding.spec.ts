import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('landing to authenticated workspace and logout', async ({page}) => {
  test.setTimeout(60000);
  const landing = process.env.UNBOUNDS_TEST_LANDING ?? 'http://localhost:3001';
  const unique = randomUUID();
  await page.goto(landing);
  await expect(page.getByRole('heading',{name:/Secure AI/})).toBeVisible();
  await page.locator('header').getByRole('link',{name:'Login',exact:true}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.getByRole('link',{name:'Create an account'}).click();
  await page.getByLabel('Full name').fill('Integration user');
  await page.getByLabel('Email address').fill(unique+'@example.test');
  await page.getByLabel('Password', { exact: true }).fill(unique);
  const signupResponse = page.waitForResponse(response => response.url().includes('/api/auth/sign-up/email'));
  await page.getByRole('button',{name:'Create account'}).click();
  const response = await signupResponse;
  if (!response.ok()) console.log(`Signup response status: ${response.status()}`);
  await expect(page).toHaveURL(/\/dashboard$/, {timeout:15000});
  await page.getByLabel('Organization name').fill('Browser workspace');
  await page.getByRole('button',{name:'Create organization'}).click();
  await page.getByRole('link',{name:'Tools'}).click();
  await page.getByRole('link',{name:/RAG Security Assessment/}).click();
  await page.getByRole('link',{name:/Create a project/}).click();
  await page.getByLabel('New project').fill('Browser project');
  await page.getByRole('button',{name:'Add project'}).click();
  await expect(page.getByRole('cell',{name:'Browser project'})).toBeVisible();
  await page.goto(new URL('/dashboard/targets',page.url()).href);
  await page.getByLabel('Target name').fill('Browser target');
  await page.locator('form').getByRole('button',{name:'Register target'}).click();
  await expect(page.getByText('Browser target',{exact:true})).toBeVisible();
  await page.getByRole('button',{name:'Log out'}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(new URL('/dashboard',page.url()).href);
  await expect(page).toHaveURL(/\/login$/);
});

