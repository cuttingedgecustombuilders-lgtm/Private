import { test, expect, a11y } from './helpers';

test.describe('F13 public site: landing and pricing', () => {
  test('F13-H1 landing page says the angle, shows the product and has one clear action', async ({ page }) => {
    await page.goto('/welcome');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Plan work for one person or ten');
    const img = page.getByRole('img', { name: /table view/ });
    await expect(img).toBeVisible();
    expect(await img.evaluate((el: HTMLImageElement) => el.complete && el.naturalWidth > 0), 'the product screenshot actually loads').toBe(true);
    await expect(page.getByRole('main').getByRole('link', { name: 'Start free' }).first()).toHaveAttribute('href', '/login?mode=up');
    await expect(page.getByRole('heading', { name: 'Questions' })).toBeVisible();
  });
  test('F13-H2 start free opens the sign up form', async ({ page }) => {
    await page.goto('/welcome');
    await page.getByRole('main').getByRole('link', { name: 'Start free' }).first().click();
    await expect(page.getByRole('heading', { name: 'Start your workspace' })).toBeVisible();
  });
  test('F13-H3 pricing shows three plans with the numbers from the product', async ({ page }) => {
    await page.goto('/pricing');
    for (const name of ['Free', 'Starter', 'Team']) await expect(page.getByRole('heading', { name, exact: true })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Studio' })).toHaveCount(0);
    await expect(page.getByText('$8', { exact: false }).first()).toBeVisible();
    await expect(page.getByText(/Yearly saves 20%/).first()).toBeVisible();
  });
  test('F13-E1 the page makes no claims about proof it does not have, and never names another product', async ({ page }) => {
    await page.goto('/welcome');
    const text = (await page.locator('body').innerText()).toLowerCase();
    for (const bad of ['trusted by', 'testimonial', 'rated', '★', 'monday', 'asana', 'trello', 'clickup', 'customers love']) expect(text, bad).not.toContain(bad);
  });
  test('F13-A1 landing and pricing have no axe violations, light and dark', async ({ page }) => {
    for (const url of ['/welcome', '/pricing']) { await page.goto(url); await a11y(page, url); }
    await page.addInitScript(() => localStorage.setItem('weekly-horse:theme', 'dark'));
    for (const url of ['/welcome', '/pricing']) { await page.goto(url); await a11y(page, url + ' dark'); }
  });
  test.describe('mobile', () => {
    test.use({ viewport: { width: 390, height: 844 } });
    for (const url of ['/welcome', '/pricing']) {
      test(`F13-M1 no sideways scroll at 390px: ${url}`, async ({ page }) => {
        await page.goto(url);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
      });
    }
  });
});
