import { expect, test, type Page } from '@playwright/test';
import { randomUUID } from 'node:crypto';

const origin = 'http://127.0.0.1:3002';
const headers = { origin };

async function signup(page: Page) {
  const r = await page.request.post('/api/auth/sign-up/email', {
    headers, data: { name: 'Browser roles fixture', email: randomUUID() + '@example.test', password: randomUUID() },
  });
  expect(r.status()).toBe(200);
  const me = await page.request.get('/api/v1/me');
  expect(me.status()).toBe(200);
  return (await me.json()).id as string;
}

test('Owner manages membership in the browser; Viewer can see projects but not evidence', async ({ browser, page }) => {
  await signup(page);
  const viewerContext = await browser.newContext({baseURL: origin});
  try {
    const viewer = await viewerContext.newPage();
    const viewerId = await signup(viewer);
    const org = await page.request.post('/api/v1/organizations', {
      headers, data: { name: 'Roles browser ' + randomUUID() },
    });
    expect(org.status()).toBe(201);
    const prefix = '/api/v1/organizations/' + (await org.json()).id;
    const label = 'Browser permission fixture';
    const created = await page.request.post(prefix + '/projects', { headers, data: { name: label } });
    expect(created.status()).toBe(201);

    await page.goto('/dashboard/settings', { waitUntil: 'domcontentloaded' });
    await expect(page.getByRole('heading', { name: 'Organization members' })).toBeVisible();
    await page.getByRole('textbox', { name: 'Account ID' }).fill(viewerId);
    await page.getByLabel('New member role').selectOption('viewer');
    await page.getByRole('button', { name: 'Add member', exact: true }).click();
    const remove = page.getByRole('button', { name: 'Remove member ' + viewerId });
    await expect(remove).toBeVisible();

    await viewer.goto('/dashboard/projects', { waitUntil: 'domcontentloaded' });
    await expect(viewer.getByRole('cell', { name: label, exact: true })).toBeVisible();
    await viewer.goto('/dashboard/settings', { waitUntil: 'domcontentloaded' });
    await expect(viewer.getByRole('heading', { name: 'Active organization' })).toBeVisible();
    await expect(viewer.getByRole('heading', { name: 'Organization members' })).toHaveCount(0);
    await viewer.goto('/dashboard/tools/rag-assessment', { waitUntil: 'domcontentloaded' });
    await expect(viewer.getByText('Viewers can see target metadata in Targets but cannot read assessment evidence.')).toBeVisible();
    expect((await viewer.request.get(prefix + '/assessments')).status()).toBe(403);

    await remove.click();
    await expect(remove).toHaveCount(0);
    expect((await viewer.request.get(prefix + '/projects')).status()).toBe(403);
  } finally {
    await viewerContext.close();
  }
});
