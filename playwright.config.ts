import { defineConfig } from '@playwright/test';
import { config } from './src/config/environment';

export default defineConfig({
  testDir: './tests',
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: process.env.CI ? 2 : undefined,
  timeout: config.timeoutMs + 5000,
  expect: { timeout: 5000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: config.baseUrl,
    extraHTTPHeaders: { Accept: 'application/json' },
    trace: 'off'
  },
  projects: [
    { name: 'public', testMatch: '**/public/**/*.spec.ts' },
    { name: 'authenticated', testMatch: '**/authenticated/**/*.spec.ts' },
    { name: 'admin', testMatch: '**/admin/**/*.spec.ts' },
    { name: 'account', testMatch: '**/account/**/*.spec.ts' }
  ]
});
