import { test, expect, alert } from './helpers';

test.describe('F10 accounts, onboarding, billing, settings, timeline', () => {
  test('F10-H1 sign in as an existing member lands on home', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('jon@studio.example');
    await page.getByLabel('Password').fill('longenough1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(page.getByRole('heading', { name: /Good to see you, Jon/ })).toBeVisible();
  });

  test('F10-N1 wrong input is explained next to the field', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email').fill('bad'); await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(alert(page)).toContainText('full address');
    await page.getByLabel('Email').fill('nobody@x.example'); await page.getByLabel('Password').fill('longenough1');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(alert(page)).toContainText('No account uses that email');
    await page.getByLabel('Email').fill('jon@studio.example'); await page.getByLabel('Password').fill('short');
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(alert(page)).toContainText('at least 8');
  });

  test('F10-E1 sign up rejects an email that already has an account', async ({ page }) => {
    await page.goto('/login');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByLabel('Your name').fill('Dup'); await page.getByLabel('Email').fill('maya@studio.example'); await page.getByLabel('Password').fill('longenough1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(alert(page)).toContainText('already has an account');
  });

  test('F10-H2 sign up goes through onboarding to a new board (after upgrading)', async ({ page }) => {
    await page.goto('/settings/billing');
    await page.getByRole('button', { name: 'Upgrade to Team' }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await page.goto('/login');
    await page.getByRole('button', { name: 'Create an account' }).click();
    await page.getByLabel('Your name').fill('Riley Chen'); await page.getByLabel('Email').fill('riley@new.example'); await page.getByLabel('Password').fill('longenough1');
    await page.getByRole('button', { name: 'Create account' }).click();
    await expect(page).toHaveURL(/\/onboarding/);
    await page.getByRole('radio', { name: /Track deals/ }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByLabel('First board').fill('Pipeline');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(page).toHaveURL(/\/boards\/b-/);
    await expect(page.locator('th', { hasText: 'Deal value' }).first()).toBeVisible();
  });

  test('F10-N2 onboarding stops at the Free plan board limit', async ({ page }) => {
    await page.goto('/onboarding');
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await page.getByRole('button', { name: 'Skip' }).click();
    await expect(alert(page)).toContainText('allows 3 boards');
  });

  test('F10-H3 upgrade, then cancel in one step: boards stay, new ones are blocked', async ({ page }) => {
    await page.goto('/settings/billing');
    await page.getByRole('button', { name: 'Upgrade to Team' }).click();
    await page.getByRole('button', { name: 'Confirm' }).click();
    await expect(page.getByText(/on the Team plan/)).toBeVisible();
    await page.goto('/');
    await page.getByRole('button', { name: 'New board' }).click();
    await page.getByLabel('Board name').fill('Fourth'); await page.keyboard.press('Enter');
    await page.goto('/settings/billing');
    await page.getByRole('button', { name: 'Cancel plan' }).click();
    await expect(page.getByRole('dialog')).toContainText('They all stay');
    await page.getByRole('button', { name: 'Cancel my plan' }).click();
    await expect(page.getByText(/on the Free plan/)).toBeVisible();
    await page.goto('/');
    await expect(page.getByRole('link', { name: 'Fourth' }).first()).toBeVisible();   // the board is still there
    await page.getByRole('button', { name: 'New board' }).click();
    await page.getByLabel('Board name').fill('Fifth'); await page.keyboard.press('Enter');
    await expect(alert(page)).toContainText('allows 3 boards');
  });

  test('F10-E2 seats: no minimum beyond the people who edit; viewers and guests are free', async ({ page }) => {
    await page.goto('/settings/billing');
    await expect(page.getByLabel('Seats')).toHaveAttribute('min', '4');                  // 4 editors, 1 viewer in the seed
    await expect(page.getByText(/plus 1 free viewer or guest/)).toBeVisible();
    await expect(page.getByText(/Viewers and guests are free/).first()).toBeVisible();
  });

  test('F10-N3 a non-admin cannot change the plan', async ({ page }) => {
    await page.goto('/settings/billing');
    await page.getByLabel('Viewing as').selectOption({ label: 'Jon Kessler' });
    await expect(page.getByRole('button', { name: 'Upgrade to Team' })).toBeDisabled();
  });

  test('F10-H4 settings: rename yourself, theme persists across reload', async ({ page }) => {
    await page.goto('/settings');
    await page.getByLabel('Display name').fill('Maya R.');
    await page.getByRole('button', { name: 'Save' }).first().click();
    await expect(page.getByLabel('Viewing as').locator('option', { hasText: 'Maya R.' })).toHaveCount(1);
    await page.getByRole('radio', { name: 'Dark' }).click();
    await page.reload();
    expect(await page.evaluate(() => document.documentElement.dataset.theme)).toBe('dark');
  });

  test('F10-H5 timeline range cell rejects an end before the start', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /^Nov 9 – Nov 18\s*, Timeline/ }).click();
    await page.locator('input[id^="te-"]').fill('2026-11-01');
    await expect(alert(page)).toContainText("end date can't be before");
    await expect(page.getByRole('button', { name: 'Save', exact: true })).toBeDisabled();
  });

  test('F10-E3 timeline bar opens the item and Esc returns focus', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('tab', { name: 'Timeline' }).click();
    const bar = page.locator('.tlbar').first();
    await bar.focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(bar).toBeFocused();
  });
});
