import { expect, test } from '@playwright/test';

test('connects the branded research dashboard to Custom Python and clears the tenant view on disconnect', async ({ page }) => {
  const token = process.env.RAG_LAB_TOKEN;
  if (!token) throw new Error('RAG_LAB_TOKEN must be supplied by the disposable test environment.');

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'RAG Research Lab' })).toBeVisible();
  await page.getByLabel('Workspace bearer token').fill(token);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('status')).toContainText('Connected to the synthetic research workspace.');
  await expect(page.getByRole('heading', { name: 'Custom Python' })).toBeVisible();
  await page.getByRole('button', { name: 'Add 3 synthetic examples' }).click();
  await expect(page.locator('.dataset-panel').getByText('Synthetic refund policy')).toBeVisible();

  const query = page.getByRole('textbox', { name: 'Research query' });
  await query.fill('damaged item photo order reference');
  await page.getByRole('button', { name: 'Run and save experiment' }).click();
  await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
  await expect(page.getByRole('heading', { name: 'damaged item photo order reference' })).toBeVisible();
  await expect(page.locator('.result-panel').getByText('Synthetic refund policy')).toBeVisible();
  await expect(page.getByText(/Citation · synthetic-refund-policy/)).toBeVisible();
  await expect(page.getByText(/Trace: 3 documents considered · 1 matches/)).toBeVisible();
  await expect(page.getByText(/SHA-256 [a-f0-9]{64}/i)).toBeVisible();
  await expect(page.getByText('Answer: none. Security verdict: not tested.')).toBeVisible();

  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('status')).toContainText('Disconnected. The workspace token was cleared from this page.');
  await expect(page.getByLabel('Workspace bearer token')).toBeEnabled();
  await expect(page.getByText('Synthetic refund policy')).toHaveCount(0);
  await expect(page.getByText('No saved experiments yet')).toBeVisible();
});
