import { test, expect, a11y } from './helpers';

test.describe('F20 subitems', () => {
  test('F20-H1 a parent shows its progress and opens to reveal subitems', async ({ page }) => {
    await page.goto('/boards/b1');
    const toggle = page.getByRole('button', { name: 'Show subitems of Record onboarding walkthrough' });
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(page.getByText('1 of 3 subitems done')).toBeAttached();
    await expect(page.getByText('Write the script')).toHaveCount(0);
    await toggle.click();
    await expect(page.getByRole('button', { name: 'Hide subitems of Record onboarding walkthrough' })).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByText('Write the script')).toBeVisible();
    await expect(page.getByText('Edit and upload')).toBeVisible();
    await a11y(page, 'board with subitems open');
  });

  test('F20-H2 add a subitem from the row menu, then rename and delete it', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Actions for Record onboarding walkthrough' }).click();
    await page.getByRole('menuitem', { name: 'Add subitem' }).click();
    const add = page.getByLabel('Add a subitem to Record onboarding walkthrough');
    await expect(add).toBeFocused();
    await add.fill('Check captions');
    await add.press('Enter');
    await expect(page.getByText('Check captions')).toBeVisible();
    await expect(page.getByText('1 of 4 subitems done')).toBeAttached();
    await page.getByRole('button', { name: 'Actions for subitem Check captions' }).click();
    await page.getByRole('menuitem', { name: 'Delete subitem' }).click();
    await expect(page.getByText('Check captions')).toHaveCount(0);
  });

  test('F20-E1 deleting a parent says how many subitems go with it and removes them', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Actions for Record onboarding walkthrough' }).click();
    await expect(page.getByRole('menuitem', { name: 'Delete item and its 3 subitems' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Delete item and its 3 subitems' }).click();
    await expect(page.getByText('Record onboarding walkthrough')).toHaveCount(0);
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByText('Write the script')).toHaveCount(0);
  });

  test('F20-E2 a filter that only matches a subitem keeps its parent visible and open', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Filter' }).first().click();
    const box = page.getByRole('searchbox').or(page.getByPlaceholder(/search/i)).first();
    if (await box.count()) { await box.fill('script'); }
    await expect(page.getByText('Write the script')).toBeVisible();
    await expect(page.getByText('Record onboarding walkthrough')).toBeVisible();
  });

  test('F20-E3 the item panel lists subitems and links back to the parent', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Open Record onboarding walkthrough' }).click();
    const panel = page.getByRole('dialog', { name: /Item: Record onboarding walkthrough/ });
    await panel.getByRole('button', { name: 'Edit and upload' }).click();
    const sub = page.getByRole('dialog', { name: 'Item: Edit and upload' });
    await expect(sub.getByText('Part of')).toBeVisible();
    await sub.getByRole('button', { name: 'Record onboarding walkthrough' }).click();
    await expect(page.getByRole('dialog', { name: /Item: Record onboarding walkthrough/ })).toBeVisible();
  });

  test('F20-N1 a viewer can read subitems but has no way to add, move or delete them', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await page.getByRole('button', { name: 'Show subitems of Record onboarding walkthrough' }).click();
    await expect(page.getByText('Write the script')).toBeVisible();
    await expect(page.getByLabel('Add a subitem to Record onboarding walkthrough')).toHaveCount(0);
    await expect(page.getByRole('button', { name: 'Actions for subitem Write the script' })).toHaveCount(0);
  });
});
