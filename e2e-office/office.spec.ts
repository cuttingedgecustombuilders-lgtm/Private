import { test, expect, type Browser, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// One story, in order: set up the office, add people, work together, and check the rules hold.
test.describe.configure({ mode: 'serial' });
const alert = (page: Page) => page.locator('[role=alert]:not(#__next-route-announcer__)');

async function axe(page: Page, label: string) {
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} (${v.nodes.length})`), `axe on ${label}`).toEqual([]);
}
async function signIn(page: Page, username: string, password: string) {
  await page.goto('/login');
  await page.getByLabel('Sign-in name').fill(username);
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
}
async function as(browser: Browser, username: string, password: string) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await ctx.newPage();
  await signIn(page, username, password);
  await expect(page.locator('#sidebar').getByText('Signed in as')).toBeVisible();
  return { ctx, page };
}

test('first visit asks for the first admin, and nothing else is reachable before that', async ({ page, request }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Set up your office' })).toBeVisible();
  expect((await request.get('/api/office/state')).status()).toBe(401);
  await axe(page, 'first-run setup');
  await page.getByLabel('Office or team name').fill('Cutting Edge');
  await page.getByLabel('Your name').fill('Dana Admin');
  await page.getByLabel('Your sign-in name').fill('dana');
  await page.getByLabel('Password').fill('short');
  await page.getByRole('button', { name: 'Create office' }).click();
  await expect(alert(page)).toContainText('at least 8');
  await page.getByLabel('Password').fill('correct horse');
  await page.getByRole('button', { name: 'Create office' }).click();
  await expect(page.locator('#sidebar').getByText('Dana Admin')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Cutting Edge' }).first()).toBeVisible();
});

test('the admin adds a member and a viewer', async ({ browser }) => {
  const { ctx, page } = await as(browser, 'dana', 'correct horse');
  await page.goto('/settings');
  await expect(page.getByRole('heading', { name: 'People' })).toBeVisible();
  await axe(page, 'settings with people');
  const add = async (name: string, user: string, role: string) => {
    await page.getByLabel('Name', { exact: true }).fill(name);
    await page.getByLabel('Sign-in name').fill(user);
    await page.getByLabel('First password').fill('first-pass-1');
    await page.getByLabel('Role', { exact: true }).selectOption(role);
    await page.getByRole('button', { name: 'Add person' }).click();
    await expect(page.getByRole('list').getByText(name, { exact: true })).toBeVisible();
  };
  await add('Mo Member', 'mo', 'member');
  await add('Vi Viewer', 'vi', 'viewer');
  await page.getByLabel('Name', { exact: true }).fill('X');
  await page.getByLabel('Sign-in name').fill('mo');
  await page.getByLabel('First password').fill('first-pass-1');
  await page.getByRole('button', { name: 'Add person' }).click();
  await expect(alert(page)).toContainText('taken');
  await ctx.close();
});

test('a wrong password is refused, a right one gets in, and signing out ends the session', async ({ page }) => {
  await signIn(page, 'mo', 'nope-nope-1');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expect(alert(page)).toContainText('do not match');
  await axe(page, 'sign in with an error');
  await page.getByLabel('Password').fill('first-pass-1');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.locator('#sidebar').getByText('Mo Member')).toBeVisible();
  await page.reload();
  await expect(page.locator('#sidebar').getByText('Mo Member')).toBeVisible();   // still signed in after a reload
  await page.getByRole('button', { name: 'Sign out' }).click();
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
});

test('work done by one person shows up for another within a few seconds', async ({ browser }) => {
  const mo = await as(browser, 'mo', 'first-pass-1');
  const dana = await as(browser, 'dana', 'correct horse');
  await mo.page.getByRole('button', { name: 'New board' }).click();
  await mo.page.getByLabel('Board name').fill('Shared plan');
  await mo.page.getByLabel('Board name').press('Enter');
  await expect(mo.page).toHaveURL(/\/boards\//);
  await expect(dana.page.locator('#sidebar').getByRole('link', { name: 'Shared plan' })).toBeVisible({ timeout: 10_000 });
  await dana.page.locator('#sidebar').getByRole('link', { name: 'Shared plan' }).click();
  const input = mo.page.getByPlaceholder('+ Add item').first();
  await input.fill('Order the sign'); await input.press('Enter');
  await expect(dana.page.getByText('Order the sign')).toBeVisible({ timeout: 10_000 });
  await mo.page.reload();
  await expect(mo.page.getByText('Order the sign')).toBeVisible();                // survives a reload: it is on the server
  await mo.ctx.close(); await dana.ctx.close();
});

test('a viewer can read but the server refuses their changes even if they try directly', async ({ browser }) => {
  const vi = await as(browser, 'vi', 'first-pass-1');
  await vi.page.locator('#sidebar').getByRole('link', { name: 'Shared plan' }).click();
  await expect(vi.page.getByText('Order the sign')).toBeVisible();
  await expect(vi.page.getByRole('button', { name: 'New board' })).toBeVisible();
  const r = await vi.page.evaluate(async () => (await fetch('/api/office/changes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ patch: { upsert: { boards: [{ id: 'evil', workspaceId: 'x', name: 'Evil', description: '', tone: 'teal' }] } } }) })).status);
  expect(r).toBe(403);
  const people = await vi.page.evaluate(async () => (await fetch('/api/office/people', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ op: 'add', name: 'Z', username: 'zed', password: 'password1', role: 'admin' }) })).status);
  expect(people).toBe(403);
  await vi.ctx.close();
});
