import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('landing to authenticated workspace and logout', async ({page}) => {
  const landing = process.env.UNBOUNDS_TEST_LANDING ?? 'http://localhost:3001';
  const unique = randomUUID();
  await page.goto(landing);
  await expect(page.getByRole('heading',{name:/Secure AI/})).toBeVisible();
  await page.getByRole('link',{name:'Sign up',exact:true}).click();
  await page.getByLabel('Name',{exact:true}).fill('Integration user');
  await page.getByLabel('Email').fill(unique+'@example.test');
  await page.getByLabel('Password').fill(unique);
  await page.getByRole('button',{name:'Sign up'}).click();
  await page.getByLabel('Organization name').fill('Browser workspace');
  await page.getByRole('button',{name:'Create organization'}).click();
  await page.getByRole('link',{name:'Projects'}).click();
  await page.getByLabel('Project name').fill('Browser project');
  await page.getByRole('button',{name:'Create project'}).click();
  await expect(page.getByText('Browser project',{exact:true})).toBeVisible();
  await page.getByRole('link',{name:'Targets'}).click();
  await page.getByLabel('Target name').fill('Browser target');
  await page.getByRole('button',{name:'Register target'}).click();
  await expect(page.getByText('Browser target',{exact:true})).toBeVisible();
  await page.getByText('Integration user',{exact:true}).click();
  await page.getByRole('button',{name:'Log out'}).click();
  await expect(page).toHaveURL(/\/login$/);
  await page.goto(new URL('/dashboard',page.url()).href);
  await expect(page).toHaveURL(/\/login$/);
});

