import { test, expect, a11y } from './helpers';
import type { Page } from '@playwright/test';

async function addLongText(page: Page) {
  await page.getByRole('button', { name: /Column$/ }).click();
  await page.getByRole('menuitem', { name: 'Long text' }).click();
  await expect(page.locator('section[aria-label="This sprint"] thead th', { hasText: 'Long text' })).toBeVisible();
}
const cell = (page: Page, item: string) => page.locator('tr', { has: page.locator(`td.name .nm > button.txt:has-text("${item}")`) }).getByRole('button', { name: /, Long text\. Edit/ });

test.describe('F17 long text column', () => {
  test('F17-H1 add the column, write several lines, save with the button', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('First line\nSecond line\n\nFourth line');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(cell(page, 'Legal review of terms')).toContainText('First line Second line Fourth line');       // one line in the grid
    await page.reload();
    await expect(cell(page, 'Legal review of terms')).toContainText('First line');
  });

  test('F17-H2 the item panel shows what was written, with its line breaks', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('Alpha\nBeta');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByRole('button', { name: 'Open Legal review of terms' }).click({ force: true });
    await page.getByRole('dialog').getByRole('button', { name: /, Long text\. Edit/ }).click();
    expect(await page.getByLabel('Long text', { exact: true }).inputValue()).toBe('Alpha\nBeta');
  });

  test('F17-H3 Ctrl+Enter saves, Escape throws the edit away, Cancel too', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('Saved with the keyboard');
    await page.keyboard.press('Control+Enter');
    await expect(page.getByLabel('Long text', { exact: true })).toHaveCount(0);
    await expect(cell(page, 'Legal review of terms')).toContainText('Saved with the keyboard');
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('This will be dropped');
    await page.keyboard.press('Escape');
    await expect(cell(page, 'Legal review of terms')).toContainText('Saved with the keyboard');
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('So will this');
    await page.getByRole('button', { name: 'Cancel', exact: true }).click();
    await expect(cell(page, 'Legal review of terms')).toContainText('Saved with the keyboard');
  });

  test('F17-E1 clearing the text empties the cell; a very long text stops at 5000 and counts down', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    const ta = page.getByLabel('Long text', { exact: true });
    await ta.fill('x'.repeat(4600));
    await expect(page.getByText('400 characters left')).toBeVisible();
    await ta.fill('y'.repeat(6000));
    expect((await ta.inputValue()).length).toBe(5000);
    await expect(page.getByText('0 characters left')).toBeVisible();
    await ta.fill('   ');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(cell(page, 'Legal review of terms')).toContainText('Add text');
  });

  test('F17-E2 emoji, accents and markup are kept as text', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('Café ☕ <img src=x onerror=alert(1)>');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await expect(cell(page, 'Legal review of terms')).toContainText('Café ☕ <img src=x onerror=alert(1)>');
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
  });

  test('F17-N1 viewers can read it but not edit it', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    await page.getByLabel('Long text', { exact: true }).fill('Readable by all');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await expect(page.locator('tr', { hasText: 'Legal review of terms' }).getByText('Readable by all')).toBeVisible();
    await expect(page.getByRole('button', { name: /, Long text\. Edit/ })).toHaveCount(0);
  });

  test('F17-E3 a public form can ask for it, with a multi-line box, and the answer lands on the board', async ({ page, context }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await page.getByRole('button', { name: 'Form', exact: true }).click();
    await page.getByRole('button', { name: 'Create a form' }).click();
    await page.getByRole('dialog').getByRole('checkbox', { name: 'Long text' }).check();
    const link = await page.getByLabel('Link').inputValue();
    const pub = await context.newPage();
    await pub.goto(link);
    await pub.getByLabel(/What do you need/).fill('Poster');
    await pub.getByLabel('Long text', { exact: false }).last().fill('Size A2\nPrinted\nMatte');
    await pub.getByRole('button', { name: 'Send' }).click();
    await expect(pub.getByText('Thank you')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.goto('/boards/b1');
    await expect(cell(page, 'Poster')).toContainText('Size A2 Printed Matte');
  });

  test('F17-E4 every pop-up stays on the screen, at the right edge and on a phone', async ({ page }) => {
    const inside = async () => page.locator('.pop').evaluate((el) => { const r = el.getBoundingClientRect(); return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight; });
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();             // the right-most column: its editor would run off the screen
    expect(await inside()).toBe(true);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    await page.getByRole('button', { name: /^Done\s*, Status/ }).first().click();
    expect(await inside()).toBe(true);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Nov 18\s*, Due/ }).click();
    expect(await inside()).toBe(true);
  });

  test('F17-A1 the editor and the grid have no axe violations, and fit a phone', async ({ page }) => {
    await page.goto('/boards/b1');
    await addLongText(page);
    await cell(page, 'Legal review of terms').click();
    await a11y(page, 'long text editor');
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
