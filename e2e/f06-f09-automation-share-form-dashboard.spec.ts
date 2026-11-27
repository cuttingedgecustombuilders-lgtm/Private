import { test, expect, a11y, alert } from './helpers';

test.describe('F06 automations, F07 sharing, F08 forms, F09 dashboard', () => {
  test('F06-H1 rule runs when status changes', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /Automate/ }).click();
    await page.locator('#tk').selectOption('status_to');
    await page.locator('#tl').selectOption({ label: 'Done' });
    await page.locator('#ak').selectOption('notify');
    await page.locator('#au').selectOption({ label: 'Maya Rivera' });
    await page.getByRole('button', { name: 'Add rule' }).click();
    await expect(page.getByText('When status changes to "Done", notify Maya Rivera')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^In progress\s*, Status/ }).first().click();
    await page.getByRole('menuitemradio', { name: 'Done' }).click();
    await page.goto('/inbox');
    await expect(page.getByText(/When status changes to "Done", notify Maya Rivera: "Record onboarding walkthrough"/)).toBeVisible();
  });

  test('F06-E1 a rule that retriggers itself is refused', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /Automate/ }).click();
    await page.locator('#tk').selectOption('any_status'); await page.locator('#ak').selectOption('set_status');
    await page.getByRole('button', { name: 'Add rule' }).click();
    await expect(alert(page)).toContainText('trigger itself');
  });

  test('F06-E2 paused rule does not run', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /Automate/ }).click();
    await page.getByRole('switch', { name: /Pause rule: Tell Maya/ }).click();
    await expect(page.getByText('paused')).toBeVisible();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /^In progress\s*, Status/ }).first().click();
    await page.getByRole('menuitemradio', { name: 'Blocked' }).click();
    await page.goto('/inbox');
    await expect(page.getByText(/Tell Maya when something is blocked: "Record onboarding/)).toHaveCount(0);
  });

  test('F06-E3 dialog traps focus and returns it on close', async ({ page }) => {
    await page.goto('/boards/b1');
    const trigger = page.getByRole('button', { name: /Automate/ });
    await trigger.focus(); await trigger.press('Enter');
    await expect(page.getByRole('dialog', { name: 'Automations' })).toBeVisible();
    for (let i = 0; i < 15; i++) await page.keyboard.press('Tab');
    expect(await page.evaluate(() => !!document.activeElement?.closest('[role=dialog]'))).toBe(true);
    await page.keyboard.press('Escape');
    await expect(trigger).toBeFocused();
  });

  test('F07-H1 invite shows as pending', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await page.getByLabel('Invite by email').fill('sam@client.example');
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(page.getByText('Invite pending')).toBeVisible();
  });

  test('F07-E1 bad and duplicate emails are explained', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await page.getByLabel('Invite by email').fill('nope');
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(alert(page)).toContainText('full address');
    await page.getByLabel('Invite by email').fill('JON@studio.example');
    await page.getByRole('button', { name: 'Invite', exact: true }).click();
    await expect(alert(page)).toContainText('already on this workspace');
  });

  test('F07-N1 a viewer cannot invite or change roles', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await page.getByRole('button', { name: 'Share', exact: true }).click();
    await expect(page.getByText('Only admins can invite')).toBeVisible();
    await expect(page.getByLabel('Role for Jon Kessler')).toBeDisabled();
  });

  test('F07-N2 a viewer cannot edit the board', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    await expect(page.getByLabel('Add item to this group').first()).toBeDisabled();
  });

  test('F08-H1 public form creates an item', async ({ page, context }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Form', exact: true }).click();
    await page.getByRole('button', { name: 'Create a form' }).click();
    const link = await page.getByLabel('Link').inputValue();
    const pub = await context.newPage();
    await pub.goto(link);
    await pub.getByLabel(/What do you need/).fill('Banner for launch');
    await pub.getByRole('button', { name: 'Send' }).click();
    await expect(pub.getByText('Thank you')).toBeVisible();
    await page.goto('/boards/b1');
    await expect(page.getByRole('button', { name: /^Banner for launch\s*, Item name/ })).toBeVisible();
  });

  test('F08-E1 required question blocks an empty send', async ({ page, context }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Form', exact: true }).click();
    await page.getByRole('button', { name: 'Create a form' }).click();
    const link = await page.getByLabel('Link').inputValue();
    const pub = await context.newPage();
    await pub.goto(link);
    await pub.getByRole('button', { name: 'Send' }).click();
    await expect(alert(pub)).toContainText('Please answer');
    await expect(pub.getByText('Thank you')).toHaveCount(0);
  });

  test('F08-E3 a paused form shows a closed message', async ({ page, context }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Form', exact: true }).click();
    await page.getByRole('button', { name: 'Create a form' }).click();
    const link = await page.getByLabel('Link').inputValue();
    await page.getByRole('switch', { name: 'Accept answers' }).click();
    const pub = await context.newPage();
    await pub.goto(link);
    await expect(pub.getByText('This form is closed')).toBeVisible();
  });

  test('F08-E4 bots that fill the hidden field create nothing', async ({ page, context }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: 'Form', exact: true }).click();
    await page.getByRole('button', { name: 'Create a form' }).click();
    const link = await page.getByLabel('Link').inputValue();
    const pub = await context.newPage();
    await pub.goto(link);
    await pub.getByLabel(/What do you need/).fill('Spam item');
    await pub.locator('input[tabindex="-1"]').fill('http://spam.example');
    await pub.getByRole('button', { name: 'Send' }).click();
    await page.goto('/boards/b1');
    await expect(page.getByText('Spam item')).toHaveCount(0);
  });

  test('F08-E2 unknown form link shows not found', async ({ page }) => {
    await page.goto('/forms/nope');
    await expect(page.getByText("We can't find that form")).toBeVisible();
  });

  test('F09-H1 dashboard totals match the seed', async ({ page }) => {
    await page.goto('/dashboards/weekly');
    await expect(page.locator('.tile', { hasText: 'Items' }).first()).toContainText('8');
    await expect(page.locator('.tile').filter({ has: page.getByText('Done', { exact: true }) })).toContainText('25%');
  });

  test('F09-E1 an empty board shows an empty state', async ({ page }) => {
    await page.goto('/dashboards/weekly');
    await page.getByLabel('Boards').selectOption({ label: 'Client onboarding' });
    await expect(page.getByText('No items to report on')).toBeVisible();
  });

  test('F09-A1 dashboard, inbox, settings, billing, login, onboarding, form have no axe violations', async ({ page }) => {
    for (const [url, id] of [['/dashboards/weekly', 'S14'], ['/inbox', 'S16'], ['/settings', 'S17'], ['/settings/billing', 'S18'], ['/login', 'S01'], ['/onboarding', 'S02'], ['/forms/nope', 'S19']] as const) {
      await page.goto(url); await a11y(page, id);
    }
  });
});
