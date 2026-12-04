import { defineConfig } from '@playwright/test';
import base from './playwright.rag.config';

export default defineConfig({
  ...base,
  testMatch: 'rag-research-framework-mux.spec.ts',
  timeout: 90_000,
  use: { ...base.use, baseURL: 'http://127.0.0.1:3016' },
});
