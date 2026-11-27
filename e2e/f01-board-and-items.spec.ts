import { test, expect, a11y, alert } from './helpers';

test.describe('F01 create a board and add work', () => {
  test('F01-H1 add an item, rename it, delete it', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Add item to this group').first().fill('Write launch email');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /^Write launch email\s*, Item name/ })).toBeVisible();
    await page.getByRole('button', { name: /^Write launch email\s*, Item name/ }).click();
    await page.keyboard.type('Write launch email v2');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /^Write launch email v2\s*, Item name/ })).toBeVisible();
    await page.getByRole('button', { name: 'Actions for Write launch email v2' }).click();
    await page.getByRole('menuitem', { name: 'Delete item' }).click();
    await expect(page.getByText('Write launch email v2')).toHaveCount(0);
  });

  test('F01-H2 add a group and collapse it', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('New group name').fill('Parking lot');
    await page.getByRole('button', { name: 'Add group' }).click();
    await expect(page.getByRole('region', { name: 'Parking lot', exact: true })).toBeVisible();
    await page.getByRole('button', { name: 'Collapse Parking lot' }).click();
    await expect(page.getByRole('button', { name: 'Expand Parking lot' })).toBeVisible();
  });

  test('F01-E1 empty name is ignored', async ({ page }) => {
    await page.goto('/boards/b1');
    const before = await page.locator('section[aria-label="This sprint"] tbody tr').count();
    await page.getByLabel('Add item to this group').first().fill('   ');
    await page.keyboard.press('Enter');
    await expect(page.locator('section[aria-label="This sprint"] tbody tr')).toHaveCount(before);
  });

  test('F01-E2 renaming an item to blank keeps the old name', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Legal review of terms\s*, Item name/ }).click();
    await page.keyboard.press('Control+A'); await page.keyboard.press('Backspace'); await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /^Legal review of terms\s*, Item name/ })).toBeVisible();
  });

  test('F01-E3 very long, emoji and accented names survive', async ({ page }) => {
    await page.goto('/boards/b1');
    const name = `Café ☕ résumé 🚀 ${'x'.repeat(200)}`;
    await page.getByLabel('Add item to this group').first().fill(name);
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: new RegExp('^Café ☕ résumé 🚀') })).toBeVisible();
    const sw = await page.evaluate(() => document.documentElement.scrollWidth);
    expect(sw).toBeLessThanOrEqual(1440);
  });

  test('F01-E4 markup in a name is shown as text, not run', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Add item to this group').first().fill('<img src=x onerror=alert(1)><b>bold</b>');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /^<img src=x onerror/ })).toBeVisible();
    await expect(page.locator('img[src="x"]')).toHaveCount(0);
  });

  test('F01-E5 refresh keeps the work', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Add item to this group').first().fill('Survives refresh');
    await page.keyboard.press('Enter');
    await page.reload();
    await expect(page.getByRole('button', { name: /^Survives refresh\s*, Item name/ })).toBeVisible();
  });

  test('F01-E6 two tabs: a change in one shows in the other', async ({ context }) => {
    const a = await context.newPage(); const b = await context.newPage();
    await a.goto('/boards/b1'); await b.goto('/boards/b1');
    await a.getByLabel('Add item to this group').first().fill('Added in tab A');
    await a.keyboard.press('Enter');
    await expect(b.getByRole('button', { name: /^Added in tab A\s*, Item name/ })).toBeVisible({ timeout: 3000 });
  });

  test('F01-E7 double submit adds one item', async ({ page }) => {
    await page.goto('/boards/b1');
    const input = page.getByLabel('Add item to this group').first();
    await input.fill('Only once');
    await Promise.all([page.keyboard.press('Enter'), page.keyboard.press('Enter')]);
    await expect(page.getByRole('button', { name: /^Only once\s*, Item name/ })).toHaveCount(1);
  });

  test('F01-E8 unknown board shows a way home', async ({ page }) => {
    await page.goto('/boards/does-not-exist');
    await expect(page.getByRole('heading', { name: /isn.t here/ })).toBeVisible();
    await expect(page.getByRole('link', { name: 'Back home' })).toBeVisible();
  });

  test('F01-N1 Free plan stops the fourth board', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('button', { name: 'New board' }).click();
    await page.getByLabel('Board name').fill('Fourth');
    await page.keyboard.press('Enter');
    await expect(alert(page)).toContainText('allows 3 boards');
    await expect(page.getByRole('link', { name: 'See plans' })).toBeVisible();
  });

  test('F01-A1 board screen has no axe violations', async ({ page }) => { await page.goto('/boards/b1'); await a11y(page, 'S05'); });
  test('F01-A2 home has no axe violations', async ({ page }) => { await page.goto('/'); await a11y(page, 'S03'); });
});
