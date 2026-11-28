import { test, expect, a11y } from './helpers';
import type { Page } from '@playwright/test';

const clean = (t: string) => t.replace(/\s*,\s*Item name.*$/s, '').trim();
async function names(page: Page, group: string) {
  const els = page.locator(`section[aria-label="${group}"] tbody tr:not(.addrow) td.name .nm > .txt`);
  return (await els.allTextContents()).map(clean);
}
async function groupsOrder(page: Page) {
  return page.locator('.boardwrap > section.card').evaluateAll((els) => els.map((e) => e.getAttribute('aria-label')));
}
async function headers(page: Page) {
  const th = page.locator('section[aria-label="This sprint"] thead th .hd > span:not(.sr-only)');
  return th.allTextContents();
}
const row = (page: Page, name: string) => page.locator('tr', { has: page.locator(`td.name .nm > button.txt:has-text("${name}")`) });
const grip = (page: Page, name: string) => page.getByRole('button', { name: `Drag to reorder ${name}`, exact: true });

test.describe('F14 drag to reorder items, groups and columns (and the keyboard route)', () => {
  test('F14-H1 move an item down from its menu, and it stays after a reload', async ({ page }) => {
    await page.goto('/boards/b1');
    expect((await names(page, 'This sprint'))[0]).toBe('Finalise pricing page copy');
    await page.getByRole('button', { name: 'Actions for Finalise pricing page copy' }).click();
    await page.getByRole('menuitem', { name: 'Move down' }).click();
    expect((await names(page, 'This sprint')).slice(0, 2)).toEqual(['Record onboarding walkthrough', 'Finalise pricing page copy']);
    await expect(page.locator('.boardwrap [role=status]')).toContainText('Moved Finalise pricing page copy down');
    await page.reload();
    await expect.poll(async () => (await names(page, 'This sprint')).slice(0, 2)).toEqual(['Record onboarding walkthrough', 'Finalise pricing page copy']);
  });

  test('F14-E1 the first item cannot move up and the last cannot move down', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Actions for Finalise pricing page copy' }).click();
    await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    await expect(page.getByRole('menuitem', { name: 'Move down' })).toBeEnabled();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Actions for Holiday email sequence' }).click();
    await expect(page.getByRole('menuitem', { name: 'Move down' })).toBeDisabled();
  });

  test('F14-H2 move an item to another group from its menu, with an activity entry', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Actions for Legal review of terms' }).click();
    await page.getByRole('menuitem', { name: 'Next up' }).click();
    expect(await names(page, 'This sprint')).not.toContain('Legal review of terms');
    expect((await names(page, 'Next up')).at(-1)).toBe('Legal review of terms');
    await page.getByRole('button', { name: 'Open Legal review of terms' }).click({ force: true });
    await page.getByRole('tab', { name: 'Activity' }).click();
    await expect(page.getByText('moved this item to "Next up"')).toBeVisible();
  });

  test('F14-H3 drag an item above another one', async ({ page }) => {
    await page.goto('/boards/b1');
    await grip(page, 'Legal review of terms').dragTo(row(page, 'Finalise pricing page copy'), { targetPosition: { x: 200, y: 3 } });
    expect((await names(page, 'This sprint'))[0]).toBe('Legal review of terms');
    await page.reload();
    await expect.poll(async () => (await names(page, 'This sprint'))[0]).toBe('Legal review of terms');
  });

  test('F14-H4 drag an item below another one in a different group', async ({ page }) => {
    await page.goto('/boards/b1');
    const target = row(page, 'Plan January roadmap offsite');
    const box = (await target.boundingBox())!;
    await grip(page, 'Legal review of terms').dragTo(target, { targetPosition: { x: 200, y: box.height - 3 } });
    expect(await names(page, 'Next up')).toEqual(['Plan January roadmap offsite', 'Legal review of terms', 'Customer interview round three']);
    expect(await names(page, 'This sprint')).not.toContain('Legal review of terms');
  });

  test('F14-H5 drop an item on a collapsed group to add it at the end', async ({ page }) => {
    await page.goto('/boards/b1');
    await grip(page, 'Legal review of terms').dragTo(page.locator('section[aria-label="Shipped"] .grp'));
    await page.getByRole('button', { name: 'Expand Shipped' }).click();
    expect((await names(page, 'Shipped')).at(-1)).toBe('Legal review of terms');
  });

  test('F14-H6 drag an item into an empty group', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('New group name').fill('Parking lot'); await page.getByRole('button', { name: 'Add group' }).click();
    await grip(page, 'Holiday email sequence').dragTo(page.locator('section[aria-label="Parking lot"] .grp'));
    expect(await names(page, 'Parking lot')).toEqual(['Holiday email sequence']);
  });

  test('F14-H7 reorder groups by dragging, and from the group menu', async ({ page }) => {
    await page.goto('/boards/b1');
    expect(await groupsOrder(page)).toEqual(['This sprint', 'Next up', 'Shipped']);
    await page.getByRole('button', { name: 'Drag to reorder group Next up' }).dragTo(page.locator('section[aria-label="This sprint"]'), { targetPosition: { x: 100, y: 4 } });
    expect(await groupsOrder(page)).toEqual(['Next up', 'This sprint', 'Shipped']);
    await page.getByRole('button', { name: 'This sprint group menu' }).click();
    await page.getByRole('menuitem', { name: 'Move down' }).click();
    expect(await groupsOrder(page)).toEqual(['Next up', 'Shipped', 'This sprint']);
    await page.reload();
    await expect.poll(() => groupsOrder(page)).toEqual(['Next up', 'Shipped', 'This sprint']);
  });

  test('F14-H8 reorder columns by dragging, and from the column menu; every group follows', async ({ page }) => {
    await page.goto('/boards/b1');
    expect((await headers(page)).slice(0, 3)).toEqual(['Status', 'Owner', 'Due']);
    await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Drag to reorder column Budget' })
      .dragTo(page.locator('section[aria-label="This sprint"] thead th', { hasText: 'Status' }), { targetPosition: { x: 4, y: 10 } });
    expect((await headers(page)).slice(0, 2)).toEqual(['Budget', 'Status']);
    const other = page.locator('section[aria-label="Next up"] thead th .hd > span:not(.sr-only)');
    expect((await other.allTextContents()).slice(0, 2)).toEqual(['Budget', 'Status']);
    await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Notes column menu' }).click();
    await page.getByRole('menuitem', { name: 'Move left' }).click();
    const h = await headers(page);
    expect(h.indexOf('Notes')).toBe(h.length - 2);
  });

  test('F14-N1 while a sort or filter is on, items cannot be reordered, and it says why', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Sort/ }).click();
    await page.getByRole('menuitemradio', { name: 'Budget' }).click();
    await page.keyboard.press('Escape');
    const g = grip(page, 'Legal review of terms');
    await expect(g).toHaveAttribute('aria-disabled', 'true');
    await expect(g).toHaveAttribute('draggable', 'false');
    await expect(g).toHaveAttribute('title', /Clear the sort, filters and grouping/);
    await page.getByRole('button', { name: 'Actions for Legal review of terms' }).click();
    await expect(page.getByRole('menuitem', { name: 'Move up' })).toBeDisabled();
    await expect(page.getByText('Clear the sort, filters and grouping to reorder items')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(grip(page, 'Legal review of terms')).toHaveAttribute('aria-disabled', 'false');
  });

  test('F14-N2 a search filter also turns item reordering off', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Search items on this board').fill('legal');
    await expect(grip(page, 'Legal review of terms')).toHaveAttribute('aria-disabled', 'true');
  });

  test('F14-N3 viewers see no handles or group menus and nothing moves', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await expect(page.getByRole('button', { name: /^Drag to reorder/ })).toHaveCount(0);
    await expect(page.getByRole('button', { name: /group menu$/ })).toHaveCount(0);
    expect((await names(page, 'This sprint'))[0]).toBe('Finalise pricing page copy');
    await expect(page.locator('tr.dragging, tr.drop-before')).toHaveCount(0);
  });

  test('F14-E2 dropping on itself or in the same place changes nothing', async ({ page }) => {
    await page.goto('/boards/b1');
    const before = await names(page, 'This sprint');
    await grip(page, 'Finalise pricing page copy').dragTo(row(page, 'Finalise pricing page copy'), { targetPosition: { x: 200, y: 3 } });
    await grip(page, 'Record onboarding walkthrough').dragTo(row(page, 'Finalise pricing page copy'), { targetPosition: { x: 200, y: 30 } }); // just below the first: already there
    expect(await names(page, 'This sprint')).toEqual(before);
  });

  test('F14-E3 other views follow the new order (kanban cards within a lane)', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Actions for Plan January roadmap offsite' }).click();
    await page.getByRole('menuitem', { name: 'Move down' }).click();
    expect((await names(page, 'Next up'))[0]).toBe('Customer interview round three');
    await page.getByRole('tab', { name: 'Board' }).click();
    const planned = page.locator('section[aria-label^="Planned,"] .ktitle');
    expect((await planned.allTextContents()).slice(0, 2)).toEqual(['Customer interview round three', 'Plan January roadmap offsite']);
  });

  test('F14-A1 the board with handles and menus has no axe violations', async ({ page }) => {
    await page.goto('/boards/b1');
    await a11y(page, 'board with drag handles');
  });
});
