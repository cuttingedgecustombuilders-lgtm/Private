import { test, expect } from './helpers';

const pages = ['/', '/boards/b1', '/inbox', '/dashboards/weekly', '/settings', '/settings/billing', '/login', '/onboarding', '/forms/nope'];

test.describe('F11 mobile width and read-only roles', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const url of pages) {
    test(`F11-M1 no sideways page scroll at 390px: ${url}`, async ({ page }) => {
      await page.goto(url);
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
  }
  test('F11-M2 board views and dialogs fit at 390px', async ({ page }) => {
    await page.goto('/boards/b1');
    for (const tab of ['Board', 'Calendar', 'Timeline']) {
      await page.getByRole('tab', { name: tab }).click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    }
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});

test.describe('F11 viewers are read-only everywhere', () => {
  test('F11-R1 a viewer cannot change cells, columns, groups or items in any view', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await expect(page.getByRole('status').filter({ hasText: 'view-only access' })).toBeVisible();
    await expect(page.getByRole('button', { name: /Status$/ })).toHaveCount(0);        // status pills are plain text
    await expect(page.getByRole('button', { name: /^Add item|Column$/ })).toHaveCount(0);
    await expect(page.getByLabel('New group name')).toBeDisabled();
    await expect(page.getByRole('button', { name: /Automate/ })).toBeDisabled();
    await page.getByRole('tab', { name: 'Board' }).click();
    await expect(page.locator('.kcard').first()).toHaveAttribute('draggable', 'false');
    await expect(page.getByLabel(/^Move .* to another lane/).first()).toBeDisabled();
  });

  test('F11-R2 a viewer can still open an item and read, but not post', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await page.getByRole('button', { name: 'Open Record onboarding walkthrough' }).click({ force: true });
    await expect(page.getByText('Script is locked')).toBeVisible();
    await expect(page.getByLabel('Write an update')).toHaveCount(0);
    await expect(page.getByText(/view-only access, so you can read updates/)).toBeVisible();
  });

  test('F11-R3 a viewer cannot create a board', async ({ page }) => {
    await page.goto('/');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await page.getByRole('button', { name: 'New board' }).click();
    await page.getByLabel('Board name').fill('Sneaky'); await page.keyboard.press('Enter');
    await expect(page.locator('[role=alert]:not(#__next-route-announcer__)')).toContainText('view-only');
  });
});
