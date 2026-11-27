import { defineConfig } from '@playwright/test';

// Tests run against a production build with the seed data. Each test gets a fresh browser
// context, so localStorage (the fake data layer) starts from the seed every time.
export default defineConfig({
  testDir: './e2e',
  timeout: 30_000,
  fullyParallel: true,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:3100',
    trace: 'off',
    launchOptions: { executablePath: '/opt/pw-browsers/chromium' },
    viewport: { width: 1440, height: 900 },
  },
  webServer: { command: 'npx next start -p 3100', url: 'http://localhost:3100', reuseExistingServer: true, timeout: 60_000 },
});
