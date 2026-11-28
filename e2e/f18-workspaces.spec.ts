import { test, expect, a11y, alert } from './helpers';
import type { Page } from '@playwright/test';

const switcher = (page: Page) => page.getByRole('button', { name: /Workspace\. Switch or manage/ });
async function upgrade(page: Page) {                       // the Free plan allows 3 boards in total, and the seed already has 3
  await page.goto('/settings/billing');
  await page.getByRole('button', { name: 'Upgrade to Team' }).click();
  await page.getByRole('button', { name: 'Confirm' }).click();
}
async function createWorkspace(page: Page, name: string) {
  await switcher(page).click();
  await page.getByRole('menuitem', { name: 'New workspace…' }).click();
  await page.locator('#wsn').fill(name);
  await page.getByRole('button', { name: 'Create workspace' }).click();
}
const sideBoards = (page: Page) => page.locator('#sidebar nav a[href^="/boards/"]').allTextContents();

test.describe('F18 more than one workspace', () => {
  test('F18-H1 create a workspace: it opens empty, and a board made there stays there', async ({ page }) => {
    await upgrade(page);
    await page.goto('/');
    await createWorkspace(page, 'Client work');
    await expect(switcher(page)).toContainText('Client work');
    expect(await sideBoards(page)).toEqual([]);
    await expect(page.getByRole('heading', { name: 'No boards yet' })).toBeVisible();
    await page.getByRole('button', { name: 'New board' }).click();
    await page.getByLabel('Board name').fill('Acme site'); await page.keyboard.press('Enter');
    expect((await sideBoards(page)).map((t) => t.trim())).toEqual(['Acme site']);
    await switcher(page).click();
    await page.getByRole('menuitemradio', { name: 'Studio' }).click();
    expect((await sideBoards(page)).map((t) => t.trim())).toEqual(['Q4 launch plan', 'Client onboarding', 'Brand refresh']);
  });

  test('F18-H2 the home page and the sidebar follow the current workspace, and the choice survives a reload', async ({ page }) => {
    await upgrade(page);
    await page.goto('/');
    await createWorkspace(page, 'Side projects');
    await page.reload();
    await expect(switcher(page)).toContainText('Side projects');
    await expect(page.getByRole('heading', { name: 'No boards yet' })).toBeVisible();
  });

  test('F18-H3 rename a workspace, from the menu and from settings', async ({ page }) => {
    await page.goto('/');
    await switcher(page).click();
    await page.getByRole('menuitem', { name: /^Rename “Studio”/ }).click();
    await page.locator('#wsn').fill('Main studio');
    await page.getByRole('button', { name: 'Save name' }).click();
    await expect(switcher(page)).toContainText('Main studio');
    await page.goto('/settings');
    await page.getByLabel('Workspace name').fill('Studio HQ');
    await page.getByRole('button', { name: 'Save' }).nth(1).click();
    await expect(switcher(page)).toContainText('Studio HQ');
  });

  test('F18-E1 names must be filled in, unique ignoring case, and 80 characters or fewer', async ({ page }) => {
    await page.goto('/');
    await switcher(page).click();
    await page.getByRole('menuitem', { name: 'New workspace…' }).click();
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(alert(page)).toContainText('Give the workspace a name');
    await page.locator('#wsn').fill(' STUDIO ');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(alert(page)).toContainText('already have a workspace with that name');
    await page.locator('#wsn').fill('x'.repeat(81));
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await expect(alert(page)).toContainText('80 characters or fewer');
  });

  test('F18-H4 deleting says what goes, needs the name typed, and falls back to another workspace', async ({ page }) => {
    await page.goto('/');
    await createWorkspace(page, 'Temp');
    await switcher(page).click();
    await page.getByRole('menuitem', { name: /^Delete “Temp”/ }).click();
    await expect(page.getByRole('dialog')).toContainText('0 boards and 0 items');
    await expect(page.getByRole('button', { name: 'Delete workspace' })).toBeDisabled();
    await page.locator('#wsd').fill('Temp');
    await page.getByRole('button', { name: 'Delete workspace' }).click();
    await expect(switcher(page)).toContainText('Studio');
    await switcher(page).click();
    await expect(page.getByRole('menuitemradio', { name: 'Temp' })).toHaveCount(0);
  });

  test('F18-H5 deleting a workspace takes its boards with it, and the count is honest', async ({ page }) => {
    await page.goto('/');
    await switcher(page).click();
    await page.getByRole('menuitem', { name: 'New workspace…' }).click();
    await page.locator('#wsn').fill('Scratch');
    await page.getByRole('button', { name: 'Create workspace' }).click();
    await page.goto('/boards/b1');                                          // opening a Studio board switches back to Studio
    await expect(switcher(page)).toContainText('Studio');
    await page.getByRole('button', { name: 'Board menu' }).click();
    await page.getByRole('menuitemradio', { name: 'Scratch' }).click();     // move Q4 launch plan into Scratch
    await switcher(page).click();
    await page.getByRole('menuitemradio', { name: 'Scratch' }).click();
    await switcher(page).click();
    await page.getByRole('menuitem', { name: /^Delete “Scratch”/ }).click();
    await expect(page.getByRole('dialog')).toContainText('1 board and 8 items');
    await page.locator('#wsd').fill('Scratch');
    await page.getByRole('button', { name: 'Delete workspace' }).click();
    await page.goto('/boards/b1');
    await expect(page.getByRole('heading', { name: /isn.t here/ })).toBeVisible();
  });

  test('F18-E2 the last workspace cannot be deleted', async ({ page }) => {
    await page.goto('/');
    await switcher(page).click();
    await expect(page.getByRole('menuitem', { name: /^Delete “Studio”/ })).toBeDisabled();
  });

  test('F18-H6 move a board to another workspace from its menu', async ({ page }) => {
    await page.goto('/');
    await createWorkspace(page, 'Archive');
    await switcher(page).click();
    await page.getByRole('menuitemradio', { name: 'Studio' }).click();
    await page.locator('#sidebar').getByRole('link', { name: 'Brand refresh' }).click();
    await page.getByRole('button', { name: 'Board menu' }).click();
    await page.getByRole('menuitemradio', { name: 'Archive' }).click();
    await expect(page.locator('.top')).toContainText('Archive');            // breadcrumb names the workspace the board is in now
    await switcher(page).click();
    await page.getByRole('menuitemradio', { name: 'Archive' }).click();
    expect((await sideBoards(page)).map((t) => t.trim())).toEqual(['Brand refresh']);
  });

  test('F18-H7 a link to a board in another workspace opens it and switches to that workspace', async ({ page }) => {
    await page.goto('/');
    await createWorkspace(page, 'Elsewhere');
    await expect(switcher(page)).toContainText('Elsewhere');
    await page.goto('/boards/b2');
    await expect(switcher(page)).toContainText('Studio');
    await expect(page.getByRole('heading', { name: 'Client onboarding', level: 1 })).toBeVisible();
  });

  test('F18-N1 members and viewers can switch workspaces but not create, rename or delete', async ({ page }) => {
    await page.goto('/');
    await createWorkspace(page, 'Shared');
    await page.getByLabel('Viewing as').selectOption({ label: 'Jon Kessler' });        // a member
    await switcher(page).click();
    await expect(page.getByRole('menuitemradio', { name: 'Shared' })).toBeVisible();
    await expect(page.getByRole('menuitem', { name: 'New workspace…' })).toHaveCount(0);
    await page.keyboard.press('Escape');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });      // a viewer
    await switcher(page).click();
    await expect(page.getByRole('menuitem', { name: /Rename|Delete/ })).toHaveCount(0);
  });

  test('F18-A1 the workspace menu and dialogs have no axe violations', async ({ page }) => {
    await page.goto('/');
    await switcher(page).click();
    await a11y(page, 'workspace menu');
    await page.getByRole('menuitem', { name: 'New workspace…' }).click();
    await a11y(page, 'new workspace dialog');
  });

  test.describe('on a phone', () => {
    test.use({ viewport: { width: 390, height: 844 } });
    test('F18-M1 the menu opens as a drawer, switches boards and workspaces, and closes itself', async ({ page }) => {
      await page.goto('/');
      await expect(page.locator('#sidebar')).not.toBeVisible();                           // closed: out of the way and out of the tab order
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await expect(page.locator('#sidebar')).toBeVisible();
      await page.locator('#sidebar').getByRole('link', { name: 'Client onboarding' }).click();
      await expect(page.getByRole('heading', { name: 'Client onboarding', level: 1 })).toBeVisible();
      await expect(page.locator('#sidebar')).not.toBeVisible();                           // closed after choosing
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await page.keyboard.press('Escape');
      await expect(page.locator('#sidebar')).not.toBeVisible();
      await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeFocused();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    });
    test('F18-M2 the workspace switcher works inside the drawer', async ({ page }) => {
      await page.goto('/');
      await page.getByRole('button', { name: 'Menu', exact: true }).click();
      await switcher(page).click();
      await page.getByRole('menuitem', { name: 'New workspace…' }).click();
      await page.locator('#wsn').fill('On my phone');
      await page.getByRole('button', { name: 'Create workspace' }).click();
      await expect(switcher(page)).toContainText('On my phone');         // the drawer is still open, showing the new workspace
    });
  });
});
