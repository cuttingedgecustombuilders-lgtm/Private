import { defineConfig } from '@playwright/test';
import { rmSync } from 'node:fs';

// The office version: a real server with a real (empty) database, one fresh data folder per run.
const DATA = '/tmp/wh-office-e2e';
rmSync(DATA, { recursive: true, force: true });
export default defineConfig({
  testDir: './e2e-office',
  timeout: 40_000,
  workers: 1,
  reporter: [['list']],
  use: { baseURL: 'http://localhost:3200', trace: 'off', launchOptions: { executablePath: '/opt/pw-browsers/chromium' }, viewport: { width: 1440, height: 900 } },
  webServer: { command: 'node scripts/office.mjs start 3200', url: 'http://localhost:3200/api/office/me', reuseExistingServer: false, timeout: 60_000, env: { WH_DATA_DIR: DATA } },
});
