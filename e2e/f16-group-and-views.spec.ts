import { test, expect, a11y, alert } from './helpers';
import type { Page } from '@playwright/test';

async function groupBy(page: Page, by: string) {
  await page.getByRole('button', { name: /^Group/ }).click();
  await page.getByRole('menuitemradio', { name: by }).click();
}
const titles = (page: Page) => page.locator('.boardwrap > section.card .grp b, .boardwrap > section.card .grp > span[style*="font-weight"], .boardwrap > section.card .grp .txt').evaluateAll((els) => els.map((e) => (e.textContent ?? '').trim()));
const groupNames = (page: Page) => page.locator('.boardwrap > section.card').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
const counts = (page: Page) => page.locator('.boardwrap > section.card .grp .ct').allTextContents();

test.describe('F16 group by, and saved views', () => {
  test('F16-H1 group by status: labels in order, counts, items under their label', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    expect(await groupNames(page)).toEqual(['Done', 'In progress', 'Blocked', 'In review', 'Planned', 'No status']);
    expect(await counts(page)).toEqual(['2', '1', '1', '1', '2', '1']);
    await expect(page.locator('section[aria-label="Blocked"]')).toContainText('Press kit and partner assets');
  });

  test('F16-H2 group by owner: an item with two owners shows under both; unassigned last', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Owner');
    const names = await groupNames(page);
    expect(names.at(-1)).toBe('Unassigned');
    await expect(page.locator('section[aria-label="Jon Kessler"]')).toContainText('Record onboarding walkthrough');
    await expect(page.locator('section[aria-label="Ana Lopes"]')).toContainText('Record onboarding walkthrough');
  });

  test('F16-H3 group by due date buckets', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Due');
    const names = await groupNames(page);
    expect(names).toContain('No date');
    expect(names.at(-1)).toBe('No date');
    expect(names.every((n) => ['Past', 'Today', 'Next 7 days', 'Later', 'No date'].includes(n!))).toBe(true);
  });

  test('F16-H4 editing while grouped works: changing a status moves the item to another group', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    await page.locator('section[aria-label="Blocked"]').getByRole('button', { name: /^Blocked\s*, Status/ }).click();
    await page.getByRole('menuitemradio', { name: 'Done' }).click();
    await expect(page.locator('section[aria-label="Blocked"]')).toHaveCount(0);                 // now empty, so the group is gone
    await expect(page.locator('section[aria-label="Done"]')).toContainText('Press kit and partner assets');
  });

  test('F16-E1 while grouped, items cannot be added, dragged or moved, and it says why', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    await expect(page.getByText('Clear the grouping to add or move items.').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Drag to reorder Legal review of terms' })).toHaveAttribute('aria-disabled', 'true');
    await expect(page.getByRole('button', { name: /^Drag to reorder group/ })).toHaveCount(0);   // virtual groups cannot be moved
    await expect(page.getByRole('button', { name: /group menu$/ })).toHaveCount(0);
  });

  test('F16-E2 grouping and filters combine; collapsing a group hides its rows; Clear all resets', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    await page.getByLabel('Search items on this board').fill('review');
    expect(await groupNames(page)).toEqual(['In review']);
    await page.getByLabel('Search items on this board').fill('');
    await page.getByRole('button', { name: 'Collapse Planned' }).click();
    await expect(page.locator('section[aria-label="Planned"] table')).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear all' }).click();
    expect(await groupNames(page)).toEqual(['This sprint', 'Next up', 'Shipped']);
  });

  test('F16-E3 grouping with no matching items says so', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    await page.getByLabel('Search items on this board').fill('zzzz');
    await expect(page.getByText('No items match your filters.')).toBeVisible();
  });

  test('F16-E4 other views ignore grouping and the Group control is table-only', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('tab', { name: 'Calendar' }).click();
    await expect(page.getByRole('button', { name: /^Group/ })).toHaveCount(0);
  });

  test('F16-V1 save a view, reload, and apply it again', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Owner');
    await page.getByRole('button', { name: /^Filter/ }).click();
    await page.getByRole('menuitemcheckbox', { name: 'In progress' }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitem', { name: 'Save as a new view…' }).click();
    await page.locator('#vn').fill('Active, by owner');
    await page.getByRole('button', { name: 'Save view' }).click();
    await expect(page.getByRole('button', { name: /^Active, by owner/ })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('button', { name: /^Views/ })).toBeVisible();                     // fresh visit: nothing applied
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitemradio', { name: 'Active, by owner' }).click();
    expect(await groupNames(page)).toEqual(['Jon Kessler', 'Ana Lopes']);                         // only "In progress" items, by owner
  });

  test('F16-V2 an edited view shows it, can be updated, and can be deleted', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Search items on this board').fill('legal');
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitem', { name: 'Save as a new view…' }).click();
    await page.locator('#vn').fill('Legal');
    await page.getByRole('button', { name: 'Save view' }).click();
    await page.getByLabel('Search items on this board').fill('legal review');
    await expect(page.getByRole('button', { name: /^Legal \(edited\)/ })).toBeVisible();
    const chip = page.getByRole('button', { name: /^Legal( \(edited\))?$/ });
    await chip.click();
    await page.getByRole('menuitem', { name: /^Update “Legal”/ }).click();
    await expect(chip).toHaveText(/^\s*Legal\s*$/);
    await chip.click();
    await page.getByRole('menuitem', { name: /^Delete “Legal”/ }).click();
    await page.getByRole('button', { name: /^Views/ }).click();
    await expect(page.getByText('None yet.')).toBeVisible();
  });

  test('F16-V3 names are required, unique per board and length-limited', async ({ page }) => {
    await page.goto('/boards/b1');
    const save = async (name: string) => {
      await page.getByRole('button', { name: /^Views/ }).click();
      await page.getByRole('menuitem', { name: 'Save as a new view…' }).click();
      await page.locator('#vn').fill(name);
      await page.getByRole('button', { name: 'Save view' }).click();
    };
    await save('   ');
    await expect(alert(page)).toContainText('Give the view a name');
    await page.getByRole('button', { name: 'Cancel' }).click();
    await save('Mine');
    await page.getByRole('button', { name: /^Mine/ }).click();
    await page.getByRole('menuitem', { name: 'Back to all items' }).click();
    await save('MINE');
    await expect(alert(page)).toContainText('already has a view with that name');
    await page.locator('#vn').fill('x'.repeat(41));
    await page.getByRole('button', { name: 'Save view' }).click();
    await expect(alert(page)).toContainText('40 characters or fewer');
  });

  test('F16-V4 a view that points at a label that was later removed still opens, without the dead filter', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Filter/ }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Blocked' }).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitem', { name: 'Save as a new view…' }).click();
    await page.locator('#vn').fill('Blocked only');
    await page.getByRole('button', { name: 'Save view' }).click();
    await page.getByRole('button', { name: 'Clear all' }).click();
    await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Status column menu' }).click();
    await page.getByRole('menuitem', { name: 'Edit labels…' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Remove Blocked' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Save labels' }).click();
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitemradio', { name: 'Blocked only' }).click();
    await expect(page.getByText('Finalise pricing page copy')).toBeVisible();
  });

  test('F16-N1 viewers can use saved views but not create, update or delete them', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Search items on this board').fill('legal');
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitem', { name: 'Save as a new view…' }).click();
    await page.locator('#vn').fill('Legal');
    await page.getByRole('button', { name: 'Save view' }).click();
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await page.getByRole('button', { name: /^Legal( \(edited\))?$/ }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Legal' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'Save as a new view…' })).toHaveCount(0);
    await page.getByRole('menuitemradio', { name: 'Legal' }).click();
    await page.getByRole('button', { name: /^Legal( \(edited\))?$/ }).click();
    await expect(page.getByRole('menuitem', { name: /^Delete/ })).toHaveCount(0);
  });

  test('F16-V5 a saved view belongs to its board only', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Search items on this board').fill('legal');
    await page.getByRole('button', { name: /^Views/ }).click();
    await page.getByRole('menuitem', { name: 'Save as a new view…' }).click();
    await page.locator('#vn').fill('Legal');
    await page.getByRole('button', { name: 'Save view' }).click();
    await page.getByRole('link', { name: 'Client onboarding' }).click();
    await page.getByRole('button', { name: /^Views/ }).click();
    await expect(page.getByRole('menuitemradio', { name: 'Legal' })).toHaveCount(0);
  });

  test('F16-E5 a new board starts clean: search, grouping and the open tab do not carry over', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    await page.getByLabel('Search items on this board').fill('legal');
    await page.getByRole('tab', { name: 'Calendar' }).click();
    await page.getByRole('link', { name: 'Client onboarding' }).click();
    await expect(page.getByRole('tab', { name: 'Table' })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('Search items on this board')).toHaveValue('');
    await expect(page.getByRole('button', { name: /^Group$/ })).toBeVisible();
  });

  test('F16-A1 grouped board and the views menu have no axe violations, and fit a phone', async ({ page }) => {
    await page.goto('/boards/b1');
    await groupBy(page, 'Status');
    await a11y(page, 'grouped board');
    await page.setViewportSize({ width: 390, height: 844 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
