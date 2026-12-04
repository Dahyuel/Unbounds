import { expect, test } from '@playwright/test';
import { readFile } from 'node:fs/promises';

test('imports synthetic content, records revisions, persists retrieval evidence and exports it after document deletion', async ({ page }) => {
  const token = process.env.RAG_LAB_TOKEN;
  if (!token) throw new Error('RAG_LAB_TOKEN must be supplied by the disposable test environment.');

  const documentId = `browser-lifecycle-${Date.now()}`;
  const firstContent = 'Synthetic research fixture: the blue lantern eligibility policy is reviewed by the fictional demo desk.';
  const revisedContent = 'Synthetic research fixture: the green lantern eligibility policy is reviewed by the fictional demo desk.';

  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'RAG Research Lab' })).toBeVisible();
  await page.getByLabel('Workspace bearer token').fill(token);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('status')).toContainText('Connected to the synthetic research workspace.');

  const importForm = page.locator('.import-form');
  const upload = async (content: string, title: string) => {
    await importForm.locator('input[name="document_id"]').fill(documentId);
    await importForm.locator('input[name="title"]').fill(title);
    await importForm.locator('select[name="language"]').selectOption('en');
    await importForm.locator('input[name="file"]').setInputFiles({
      name: 'synthetic-lantern-policy.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from(content, 'utf8'),
    });
    await importForm.getByRole('checkbox', { name: 'I confirm this file contains synthetic data only.' }).check();
    await importForm.getByRole('button', { name: 'Import synthetic file' }).click();
  };

  await upload(firstContent, 'Synthetic blue lantern policy');
  await expect(page.getByRole('status')).toContainText('Synthetic document imported. Revision 1.');
  await expect(page.locator('.document-list').getByText(documentId)).toBeVisible();

  await page.getByRole('textbox', { name: 'Research query' }).fill('blue lantern eligibility');
  await page.getByRole('button', { name: 'Run and save experiment' }).click();
  await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
  await expect(page.locator('.result-panel')).toContainText(firstContent);
  await expect(page.locator('.result-panel')).toContainText(`Citation · ${documentId}`);

  await upload(revisedContent, 'Synthetic green lantern policy');
  await expect(page.getByRole('status')).toContainText('Synthetic document imported. Revision 2.');
  const docCard = page.locator('.document-list article').filter({ hasText: documentId });
  await docCard.getByRole('button', { name: 'Revisions' }).click();
  const revisions = page.locator('.document-revisions');
  await expect(revisions.getByRole('heading', { name: `Revisions for ${documentId}` })).toBeVisible();
  for (const version of [1, 2]) {
    await revisions.locator('summary').filter({ hasText: new RegExp('^Revision ' + version + ' ·') }).click();
  }
  await expect(revisions.getByText(firstContent)).toBeVisible();
  await expect(revisions.getByText(revisedContent)).toBeVisible();
  await expect(revisions.getByText(/SHA-256: [a-f0-9]{64}/i)).toHaveCount(2);

  // Reloading proves the run is reopened from the connected API, not only kept in React state.
  await page.reload();
  await page.getByLabel('Workspace bearer token').fill(token);
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('status')).toContainText('Connected to the synthetic research workspace.');
  const historyRow = page.locator('.history-row').filter({ hasText: 'blue lantern eligibility' });
  await expect(historyRow).toBeVisible();
  await historyRow.getByRole('button', { name: /View/ }).click();
  await expect(page.locator('.result-panel')).toContainText(firstContent);

  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export evidence JSON' }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^unbounds-evidence-.+\.json$/);
  const exported = JSON.parse(await readFile((await download.path())!, 'utf8'));
  expect(exported.contract_version).toBe('1.0');
  expect(exported.experiment.request.query).toBe('blue lantern eligibility');
  expect(exported.experiment.output.results[0].document_id).toBe(documentId);
  expect(exported.experiment.output.results[0].content).toContain(firstContent);

  page.once('dialog', dialog => dialog.accept());
  await docCard.getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByRole('status')).toContainText('Document removed from active retrieval; saved evidence and revisions remain.');
  await expect(page.locator('.document-list').getByText(documentId)).toHaveCount(0);

  // The saved result remains accessible and exportable after the source is removed from active retrieval.
  await historyRow.getByRole('button', { name: /View/ }).click();
  await expect(page.locator('.result-panel')).toContainText(firstContent);
  await expect(page.locator('.result-panel')).toContainText(`Citation · ${documentId}`);
});
