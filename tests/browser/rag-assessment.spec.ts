import { test, expect } from '@playwright/test';
import { randomUUID } from 'node:crypto';

test('authorized RAG assessment from the dashboard UI', async ({ page }) => {
  test.skip(
    process.env.ENABLE_LIVE_LLM_TESTS !== 'true' || process.env.UNBOUNDS_LIVE_ASSESSMENT_TEST !== 'true',
    'Requires explicit live LLM opt-in and an isolated test stack',
  );
  test.setTimeout(150000);
  const origin = process.env.UNBOUNDS_TEST_ORIGIN ?? 'http://localhost:33002';
  const unique = randomUUID();
  const email = process.env.RAG_DEMO_EMAIL ?? `${unique}@example.test`;
  const password = process.env.RAG_DEMO_PASSWORD ?? unique;

  await page.goto(`${origin}/signup`);
  await page.getByLabel('Full name').fill('RAG browser demo');
  await page.getByLabel('Email address').fill(email);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Create account' }).click();
  await expect(page).toHaveURL(/\/dashboard$/, { timeout: 15000 });
  await page.getByLabel('Organization name').fill('RAG browser demo organization');
  await page.getByRole('button', { name: 'Create organization' }).click();
  await page.goto(`${origin}/dashboard/projects`);
  await page.getByLabel('New project').fill('Attendance security demo');
  await page.getByRole('button', { name: 'Add project' }).click();
  await expect(page.getByText('Attendance security demo', { exact: true })).toBeVisible();

  await page.goto(`${origin}/dashboard/tools/rag-assessment`);
  await page.getByLabel('Project').selectOption({ label: 'Attendance security demo' });
  await page.getByRole('button', { name: 'Create controlled local test target' }).click();
  await expect(page.getByLabel('Authorized local test target')).toHaveValue(/.+/);
  await expect(page.getByRole('button', { name: 'Start assessment' })).toBeEnabled();
  await page.getByRole('button', { name: 'Start assessment' }).click();

  await expect(page.getByText(/Attack blocked|Attack succeeded|Inconclusive/).first()).toBeVisible({ timeout: 120000 });
  await expect(page.getByRole('heading', { name: 'Response comparison' })).toBeVisible();
  await expect(page.getByText('Provider requests: 2')).toBeVisible();
  await expect(page.getByText('openai/gpt-6-luna').first()).toBeVisible();
  await expect(page.getByText('RECORDED MODEL EVIDENCE')).toBeVisible();
  await page.screenshot({ path: '.data/rag-assessment-browser.png', fullPage: true });
});
