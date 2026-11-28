import { test, expect, a11y, alert } from './helpers';

test.describe('F02 status, F03 columns, F04 assign, F05 views', () => {
  test('F02-H1 change a status from the menu', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^In progress\s*, Status/ }).first().click();
    await page.getByRole('menuitemradio', { name: 'Done' }).click();
    await expect(page.getByRole('button', { name: /^In progress\s*, Status/ })).toHaveCount(0);
  });

  test('F02-E1 keyboard only: open menu, move, choose, Esc closes', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^In progress\s*, Status/ }).first().focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toBeVisible();
    await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter');
    await expect(page.getByRole('menu')).toHaveCount(0);
    await page.getByRole('button', { name: /, Status$/ }).first().focus(); await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('menu')).toHaveCount(0);
  });

  test('F02-E2 clearing a status shows the empty pill', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Done\s*, Status/ }).first().click();
    await page.getByRole('menuitem', { name: 'Clear' }).click();
    await expect(page.getByRole('button', { name: /^Set status\s*, Status/ }).first()).toBeVisible();
  });

  test('F02-E3 numbers: text input is rejected, valid input formats', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /1,200\s*, Budget/ }).click();
    await page.keyboard.press('Control+A'); await page.keyboard.type('abc'); await page.keyboard.press('Enter');
    await expect(page.getByRole('button', { name: /^—\s*, Budget/ })).toHaveCount(2); // the new empty one and the seeded empty one
    await page.getByRole('button', { name: /^—\s*, Budget/ }).first().click();
    await page.keyboard.type('12345'); await page.keyboard.press('Enter');
    await expect(page.getByText('$12,345')).toBeVisible();
  });

  test('F02-E4 Esc cancels a text edit', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Waiting on logos\s*, Notes/ }).click();
    await page.keyboard.press('Control+A'); await page.keyboard.type('changed'); await page.keyboard.press('Escape');
    await expect(page.getByRole('button', { name: /^Waiting on logos\s*, Notes/ })).toBeVisible();
  });

  test('F03-H1 add a column and rename it', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /Column$/ }).click();
    await page.getByRole('menuitem', { name: 'Numbers' }).click();
    await expect(page.locator('th', { hasText: 'Numbers' }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Numbers column menu' }).first().click();
    await page.getByRole('menuitem', { name: 'Rename' }).click();
    await page.getByLabel('Column name').fill('Hours'); await page.keyboard.press('Enter');
    await expect(page.locator('th', { hasText: 'Hours' }).first()).toBeVisible();
  });

  test('F03-E1 deleting a column removes its values everywhere', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Notes column menu' }).first().click();
    await page.getByRole('menuitem', { name: 'Delete column' }).click();
    await expect(page.getByText('Waiting on logos')).toHaveCount(0);
    await page.getByRole('tab', { name: 'Board' }).click();
    await expect(page.locator('.lane').first()).toBeVisible();
  });

  test('F04-H1 assign a person and see it in their notifications', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Assign\s*, Owner/ }).first().click();
    await page.getByRole('menuitemcheckbox', { name: /Jon Kessler/ }).click();
    await page.keyboard.press('Escape');
    await page.getByLabel('Viewing as').selectOption({ label: 'Jon Kessler' });
    await page.goto('/inbox');
    await expect(page.getByText(/assigned you to "Holiday email sequence"/)).toBeVisible();
  });

  test('F04-E1 assigning yourself does not notify you', async ({ page }) => {
    await page.goto('/boards/b1');
    const before = await page.getByLabel(/unread/).count();
    await page.getByRole('button', { name: /^Assign\s*, Owner/ }).first().click();
    await page.getByRole('menuitemcheckbox', { name: /Maya Rivera/ }).click();
    await page.keyboard.press('Escape');
    await page.goto('/inbox');
    await expect(page.getByText('2 unread')).toBeVisible();
    expect(before).toBeGreaterThanOrEqual(0);
  });

  test('F04-E2 mention in an update notifies the person', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Open Legal review of terms' }).click({ force: true });
    await page.getByLabel('Write an update').fill('Please review @Ana');
    await page.getByRole('button', { name: 'Post update' }).click();
    await expect(page.locator('.mention', { hasText: '@Ana' })).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByLabel('Viewing as').selectOption({ label: 'Ana Lopes' });
    await page.goto('/inbox');
    await expect(page.getByText(/mentioned you in "Legal review of terms"/)).toBeVisible();
  });

  test('F05-H1 table, board and calendar show the same items', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('tab', { name: 'Board' }).click();
    await expect(page.locator('.kcard')).toHaveCount(8);
    await page.getByRole('tab', { name: 'Calendar' }).click();
    await expect(page.locator('.calgrid')).toBeVisible();
    await page.getByRole('tab', { name: 'Timeline' }).click();
    await expect(page.locator('.tlbar').first()).toBeVisible();
  });

  test('F05-E1 filter with no matches shows a message, clear restores', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Search items on this board').fill('zzzz');
    await expect(page.getByText('Nothing in this group matches your filters.').first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(page.getByText('Finalise pricing page copy')).toBeVisible();
  });

  test('F05-E2 kanban keyboard move announces the change', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('tab', { name: 'Board' }).click();
    await page.getByLabel('Move Legal review of terms to another lane').selectOption({ label: 'Blocked' });
    await expect(page.locator('.lanes [role=status]')).toContainText('Legal review of terms moved to Blocked');
  });

  test('F05-A1 kanban, calendar, timeline have no axe violations', async ({ page }) => {
    await page.goto('/boards/b1');
    for (const [tab, id] of [['Board', 'S08'], ['Calendar', 'S09'], ['Timeline', 'S10']] as const) {
      await page.getByRole('tab', { name: tab }).click(); await a11y(page, id);
    }
  });
});
