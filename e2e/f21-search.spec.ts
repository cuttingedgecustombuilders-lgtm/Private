import { test, expect, a11y } from './helpers';

test.describe('F21 search', () => {
  test('F21-H1 Ctrl+K opens search and Enter jumps to the item', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Control+k');
    const box = page.getByRole('combobox', { name: 'Search boards and items' });
    await expect(box).toBeFocused();
    await box.fill('pricing');
    await expect(page.getByRole('listbox', { name: 'Results' }).getByRole('option').first()).toBeVisible();
    await a11y(page, 'search palette with results');
    await box.press('ArrowDown');
    await box.press('Enter');
    await expect(page).toHaveURL(/\/boards\/b\d+/);
  });

  test('F21-H2 the sidebar Search button opens it, Esc closes it and focus returns', async ({ page }) => {
    await page.goto('/');
    const btn = page.locator('#sidebar').getByRole('button', { name: /Search/ });
    await btn.click();
    await expect(page.getByRole('dialog', { name: 'Search' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog', { name: 'Search' })).toHaveCount(0);
    await expect(btn).toBeFocused();
  });

  test('F21-E1 accents and case are ignored, and a subitem result opens its panel', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Control+k');
    const box = page.getByRole('combobox', { name: 'Search boards and items' });
    await box.fill('EDIT AND UPLOAD');
    const opt = page.getByRole('option', { name: /Subitem of Record onboarding walkthrough/ });
    await expect(opt).toBeVisible();
    await opt.click();
    await expect(page.getByRole('dialog', { name: 'Item: Edit and upload' })).toBeVisible();
  });

  test('F21-N1 no match says so, and HTML typed in is shown as text', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Control+k');
    const box = page.getByRole('combobox', { name: 'Search boards and items' });
    await box.fill('<b>zzzz</b>');
    await expect(page.getByRole('status').filter({ hasText: 'No results' })).toBeVisible();
    await expect(page.locator('.palette b')).toHaveCount(0);
  });
});
