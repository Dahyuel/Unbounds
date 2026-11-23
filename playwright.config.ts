import {defineConfig} from '@playwright/test';
export default defineConfig({
  testDir:'tests/browser',
  use:{viewport:{width:1280,height:900},channel:process.env.PLAYWRIGHT_CHANNEL},
});

