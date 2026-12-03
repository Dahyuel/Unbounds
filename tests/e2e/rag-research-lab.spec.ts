import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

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
  await query.fill('damaged photo refunds');
  await page.getByRole('button', { name: 'Run and save experiment' }).click();
  await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
  await expect(page.getByRole('heading', { name: 'damaged photo refunds' })).toBeVisible();
  await expect(page.locator('.result-panel').getByText('Synthetic refund policy')).toBeVisible();
  await expect(page.getByText(/Citation · synthetic-refund-policy/)).toBeVisible();
  await expect(page.getByText(/Trace: 3 documents considered · 1 matches/)).toBeVisible();
  await expect(page.getByText(/SHA-256 [a-f0-9]{64}/i)).toBeVisible();
  await expect(page.getByText('Answer: none. Security verdict: not tested.')).toBeVisible();

  await query.fill('=1+1');
  await page.getByRole('button', { name: 'Run and save experiment' }).click();
  await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
  await page.getByLabel('Compare custom-python run damaged photo refunds').check();
  await page.getByLabel('Compare custom-python run =1+1').check();
  await expect(page.getByRole('heading', { name: 'Selected runs · 2' })).toBeVisible();
  const comparison = page.getByRole('region', { name: 'Run comparison' });
  await expect(comparison.getByText('damaged photo refunds', { exact: true })).toBeVisible();
  await expect(comparison.getByText('=1+1', { exact: true })).toBeVisible();
  const csvDownload = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export comparison CSV' }).click();
  const download = await csvDownload;
  expect(download.suggestedFilename()).toBe('unbounds-research-comparison.csv');
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv).toContain('"experiment_id","created_at","query"');
  expect(csv).toContain("'=1+1");
  expect(csv).toContain('custom-python');

  await page.getByRole('button', { name: 'Disconnect' }).click();
  await expect(page.getByRole('status')).toContainText('Disconnected. The workspace token and imported comparison files were cleared from this page.');
  await expect(page.getByLabel('Workspace bearer token')).toBeEnabled();
  await expect(page.getByText('Synthetic refund policy')).toHaveCount(0);
  await expect(page.getByText('No saved experiments yet')).toBeVisible();
  await expect(comparison).toHaveCount(0);
});

test('compares an explicitly imported framework export as unverified, keeps it local and neutralizes CSV formulas', async ({ page }) => {
  const token = process.env.RAG_LAB_TOKEN;
  if (!token) throw new Error('RAG_LAB_TOKEN must be supplied by the disposable test environment.');

  await page.goto('/');
  await page.getByLabel('Workspace bearer token').fill(token);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('status')).toContainText('Connected to the synthetic research workspace.');

  const input = page.getByLabel('Import framework evidence JSON');
  await input.setInputFiles('tests/e2e/fixtures/cross-framework-evidence.json');
  await expect(page.getByRole('status')).toContainText('source and digest are not verified');
  await page.getByLabel(/Compare imported llamaindex run/).check();
  const comparison = page.getByRole('region', {name:'Run comparison'});
  await expect(comparison.getByText('Local import · not server-verified')).toBeVisible();
  await expect(comparison.getByText('Raw retrieval scores from different frameworks or configurations are not directly comparable.')).toBeVisible();
  await expect(comparison.locator('mark')).toHaveCount(0);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', {name:'Export comparison CSV'}).click();
  const download = await downloadPromise;
  const csv = await readFile((await download.path())!, 'utf8');
  expect(csv).toContain('"origin","experiment_id"');
  expect(csv).toContain("'=2+2");
  expect(csv).toContain('local-import-unverified');
  expect(csv).toContain('<mark>Literal markup</mark>');

  await page.getByRole('button', {name:'Clear imported evidence'}).click();
  await expect(page.getByText('external-lab-run-001')).toHaveCount(0);
  await page.getByRole('button', {name:'Disconnect'}).click();
  await expect(page.getByLabel('Import framework evidence JSON')).toHaveCount(0);
});
