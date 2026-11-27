import { test, a11y } from './helpers';

// The tokens were checked with contrast.py; this scan checks the real rendered pages in dark mode too.
test.describe('F12 dark theme accessibility scans', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('weekly-horse:theme', 'dark'));
  });
  for (const [url, id] of [['/', 'S03'], ['/boards/b1', 'S05'], ['/inbox', 'S16'], ['/dashboards/weekly', 'S14'], ['/settings', 'S17'], ['/settings/billing', 'S18'], ['/login', 'S01']] as const) {
    test(`F12-A1 ${id} dark`, async ({ page }) => { await page.goto(url); await page.waitForTimeout(200); await a11y(page, `${id} dark`); });
  }
  test('F12-A2 board views dark', async ({ page }) => {
    await page.goto('/boards/b1');
    for (const tab of ['Board', 'Calendar', 'Timeline']) { await page.getByRole('tab', { name: tab }).click(); await a11y(page, `${tab} dark`); }
  });
});
