import { test, expect, a11y, alert } from './helpers';
import type { Page } from '@playwright/test';

async function openEditor(page: Page) {
  await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Status column menu' }).click();
  await page.getByRole('menuitem', { name: 'Edit labels…' }).click();
  await expect(page.getByRole('dialog', { name: 'Labels for Status' })).toBeVisible();
}
const dlg = (page: Page) => page.getByRole('dialog', { name: 'Labels for Status' });
const nameInput = (page: Page, n: number) => dlg(page).getByLabel(`Name of label ${n}`);

test.describe('F15 edit status labels', () => {
  test('F15-H1 rename and recolour a label: items keep it, everywhere it shows the new name', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await nameInput(page, 2).fill('Working on it');
    await dlg(page).getByRole('radiogroup', { name: /Colour of Working on it/ }).getByRole('radio', { name: 'Purple' }).click();
    await dlg(page).getByRole('button', { name: 'Save labels' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    await expect(page.getByRole('button', { name: /^Working on it\s*, Status/ })).toBeVisible();       // the item that was "In progress"
    await expect(page.getByRole('button', { name: /^In progress\s*, Status/ })).toHaveCount(0);
    await page.getByRole('tab', { name: 'Board' }).click();
    await expect(page.locator('section[aria-label^="Working on it,"]')).toBeVisible();                // kanban lane follows
  });

  test('F15-H2 add a label and use it straight away', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await dlg(page).getByRole('button', { name: 'Add a label' }).click();
    await dlg(page).getByLabel('Name of label 6').fill('On hold');
    await dlg(page).getByRole('button', { name: 'Save labels' }).click();
    await page.getByRole('button', { name: /^Set status\s*, Status/ }).first().click();
    await page.getByRole('menuitemradio', { name: 'On hold' }).click();
    await expect(page.getByRole('button', { name: /^On hold\s*, Status/ })).toBeVisible();
  });

  test('F15-H3 removing a label says what it will do, then clears it and pauses the automation that needs it', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await dlg(page).getByRole('button', { name: 'Remove Blocked' }).click();
    await expect(dlg(page)).toContainText('will clear it on 1 item and pause 1 automation');
    await dlg(page).getByRole('button', { name: 'Save labels' }).click();
    await expect(page.getByRole('button', { name: /^Blocked\s*, Status/ })).toHaveCount(0);
    await page.getByRole('button', { name: /Automate/ }).click();
    await expect(page.getByText('paused')).toBeVisible();
  });

  test('F15-H4 reorder labels: the status menu follows the new order', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await dlg(page).getByRole('button', { name: 'Move Planned up' }).click();   // Planned: 5th -> 4th
    await dlg(page).getByRole('button', { name: 'Save labels' }).click();
    await page.getByRole('button', { name: /^Done\s*, Status/ }).first().click();
    const items = await page.getByRole('menuitemradio').allTextContents();
    expect(items.map((t) => t.trim())).toEqual(['Done', 'In progress', 'Blocked', 'Planned', 'In review']);
  });

  test('F15-E1 blank, duplicate and too-long names are explained and nothing is saved', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await nameInput(page, 2).fill('done');                 // same as label 1, "Done"
    await nameInput(page, 3).fill('x'.repeat(31));
    await nameInput(page, 4).fill('   ');
    await dlg(page).getByRole('button', { name: 'Save labels' }).click();
    await expect(dlg(page)).toBeVisible();
    await expect(alert(page).filter({ hasText: 'Give this label a name.' })).toHaveCount(1);
    await expect(alert(page).filter({ hasText: 'already has this name' })).toHaveCount(2);        // both rows flagged
    await expect(alert(page).filter({ hasText: '30 characters or fewer' })).toHaveCount(1);
    await dlg(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: /^Done\s*, Status/ }).first()).toBeVisible();   // unchanged
  });

  test('F15-E2 the last label cannot be removed', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    for (const n of ['Done', 'In progress', 'Blocked', 'In review']) await dlg(page).getByRole('button', { name: `Remove ${n}` }).click();
    await expect(dlg(page).getByRole('button', { name: 'Remove Planned' })).toBeDisabled();
  });

  test('F15-E3 cancelling discards edits', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await nameInput(page, 1).fill('Finished');
    await dlg(page).getByRole('button', { name: 'Cancel' }).click();
    await expect(page.getByRole('button', { name: /^Done\s*, Status/ }).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /^Finished\s*, Status/ })).toHaveCount(0);
  });

  test('F15-E4 a status filter on a removed label is dropped, so the board is not left empty', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Filter/ }).click();
    await page.getByRole('menuitemcheckbox', { name: 'Blocked' }).click();
    await page.keyboard.press('Escape');
    await openEditor(page);
    await dlg(page).getByRole('button', { name: 'Remove Blocked' }).click();
    await dlg(page).getByRole('button', { name: 'Save labels' }).click();
    await expect(page.getByText('Finalise pricing page copy')).toBeVisible();
  });

  test('F15-N1 viewers cannot edit labels', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await expect(page.getByRole('button', { name: 'Status column menu' })).toHaveCount(0);
  });

  test('F15-E5 colour is never the only signal, and the editor is keyboard operable and accessible', async ({ page }) => {
    await page.goto('/boards/b1');
    await openEditor(page);
    await expect(dlg(page).getByRole('radio', { name: 'Purple' }).first()).toHaveAttribute('title', 'Purple');
    await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    await a11y(page, 'label editor');
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('F15-M1 the editor fits a 390px screen', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/boards/b1');
    await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Status column menu' }).click();
    await page.getByRole('menuitem', { name: 'Edit labels…' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
  });
});
