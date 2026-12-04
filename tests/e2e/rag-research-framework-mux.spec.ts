import { expect, test } from '@playwright/test';

const services = [
  ['custom-python', 'RAG_MUX_CUSTOM_PYTHON'],
  ['langchain', 'RAG_MUX_LANGCHAIN'],
  ['llamaindex', 'RAG_MUX_LLAMAINDEX'],
  ['haystack', 'RAG_MUX_HAYSTACK'],
] as const;

test('switches between independently installed framework services without carrying over credentials or records', async ({ page }) => {
  const tokens = services.map(([id, key]) => {
    const value = process.env[key];
    if (!value) throw new Error('Missing disposable CI token for ' + id);
    return value;
  });
  await page.goto('/', { waitUntil: 'domcontentloaded' });
  const picker = page.getByRole('combobox', { name: 'Framework service' });
  await expect(picker).toBeVisible();
  const response = await page.request.get('/api/research/configured-frameworks');
  expect(response.status()).toBe(200);
  expect(await response.json()).toEqual({ multi_service: true, frameworks: services.map(([id]) => id) });
  expect((await page.request.get('/api/research/frameworks', {
    headers: { 'x-lab-token': tokens[0], 'x-lab-framework': 'unsupported-framework' },
  })).status()).toBe(400);

  const access = page.getByLabel('Workspace bearer token');
  const query = page.getByRole('textbox', { name: 'Research query' });
  for (let i = 0; i < services.length; ++i) {
    const [id] = services[i];
    await picker.selectOption(id);
    await expect(access).toHaveValue('');
    if (i > 0) {
      await expect(page.locator('.history-row').filter({ hasText: 'mux receipt' })).toHaveCount(0);
      // Ordinary negative authorization check across two independent fixtures.
      const denied = await page.request.get('/api/research/frameworks', {
        headers: { 'x-lab-token': tokens[i - 1], 'x-lab-framework': id },
      });
      expect(denied.status()).toBe(401);
    }
    await access.fill(tokens[i]);
    await page.getByRole('button', { name: 'Connect', exact: false }).click();
    await expect(page.getByRole('status')).toContainText('Connected to the ' + id + ' synthetic research workspace.');
    await expect(page.locator('.framework-active')).toHaveCount(1);
    const active = await page.request.get('/api/research/frameworks', {
      headers: { 'x-lab-token': tokens[i], 'x-lab-framework': id },
    });
    expect(active.status()).toBe(200);
    expect((await active.json()).frameworks.filter((f: { available: boolean }) => f.available)
      .map((f: { id: string }) => f.id)).toEqual([id]);
    await page.getByRole('button', { name: 'Add 3 synthetic examples' }).click();
    await expect(page.getByRole('status')).toContainText('Three synthetic example documents');
    await query.fill('Refund damaged item mux receipt ' + id);
    await page.getByRole('button', { name: 'Run and save experiment' }).click();
    await expect(page.getByRole('status')).toContainText('Experiment completed and saved.');
    await expect(page.locator('.history-row').filter({ hasText: 'mux receipt ' + id })).toBeVisible();
    await expect(page.locator('.result-panel').locator('.result-meta').first()).toContainText(id);
  }
  await picker.selectOption(services[0][0]);
  await access.fill(tokens[0]);
  await page.getByRole('button', { name: 'Connect', exact: false }).click();
  await expect(page.locator('.history-row').filter({ hasText: 'mux receipt custom-python' })).toBeVisible();
  await expect(page.locator('.history-row').filter({ hasText: 'mux receipt haystack' })).toHaveCount(0);
});
