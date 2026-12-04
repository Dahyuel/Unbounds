import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: '.',
  testMatch: ['platform-account-security.spec.ts', 'platform-organization-roles.spec.ts'],
  timeout: 60_000,
  expect: { timeout: 10_000 },
  workers: 1,
  retries: 0,
  reporter: 'line',
  use: {
    baseURL: 'http://127.0.0.1:3002',
    browserName: 'chromium',
    actionTimeout: 12_000,
    navigationTimeout: 18_000,
    screenshot: 'off',
    trace: 'off',
    video: 'off',
  },
});
