import { expect, test } from '@playwright/test';

test('runs model controls and cosine abstention through the actual dashboard', async ({ page }) => {
  const token = process.env.RAG_LAB_TOKEN;
  if (!token) throw new Error('RAG_LAB_TOKEN must be supplied by the disposable model test environment.');
  await page.goto('/');
  await page.getByLabel('Workspace bearer token').fill(token);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('status')).toContainText('Connected to the synthetic research workspace.');
  await page.getByRole('button', { name: 'Add 3 synthetic examples' }).click();
  await expect(page.getByRole('status')).toContainText('Three synthetic example documents');
  await page.getByLabel('Retrieval mode').selectOption('dense');
  await page.getByLabel('Minimum cosine similarity (optional)').fill('0.8');
  await page.getByLabel('Rerank candidates (fixture-reranker)').check();
  await page.getByLabel('Generate an answer from citations (fixture-generator)').check();
  const q = page.getByRole('textbox', { name: 'Research query' });
  await q.fill('Refund for damaged item');
  await page.getByRole('button', { name: 'Run and save experiment' }).click();
  await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
  const answer = page.getByRole('region', { name: 'Generated answer' });
  await expect(answer.getByText('Request a photo for a damaged item.', { exact: true })).toBeVisible();
  await expect(answer.getByText('Citations: synthetic-refund-policy', { exact: true })).toBeVisible();
  await expect(page.getByText('Embedding model: fixture-embeddings · minimum cosine 0.8', {exact:true})).toBeVisible();
  await q.fill('The Moon and its orbit');
  await page.getByRole('button', { name: 'Run and save experiment' }).click();
  await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
  await expect(page.getByText('No matching documents', { exact: true })).toBeVisible();
  await expect(answer).toHaveCount(0);
});
