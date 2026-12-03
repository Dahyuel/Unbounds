import { defineConfig } from '@playwright/test';
import base from './playwright.rag.config';

export default defineConfig({
  ...base,
  testMatch: 'rag-research-model-controls.spec.ts',
  use: { ...base.use, baseURL: 'http://127.0.0.1:3015' },
});
