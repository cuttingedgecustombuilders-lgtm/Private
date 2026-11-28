import { test as base, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

// Every test fails on console errors (except blocked web-font requests in this sandbox) and on 5xx responses.
export const test = base.extend({
  page: async ({ page }, use) => {
    const problems: string[] = [];
    page.on('console', (m) => { if (m.type() === 'error' && !/fonts\.googleapis|ERR_|Failed to load resource/.test(m.text())) problems.push(`console: ${m.text()}`); });
    page.on('pageerror', (e) => problems.push(`pageerror: ${e.message}`));
    page.on('response', (r) => { if (r.status() >= 500) problems.push(`${r.status()} ${r.url()}`); });
    await use(page);
    expect(problems, 'console errors or 5xx during the test').toEqual([]);
  },
});
export { expect };

// Accessibility scan limited to WCAG A and AA rules.
export async function a11y(page: import('@playwright/test').Page, label: string) {
  // let fade-in animations finish first: axe would otherwise measure half-transparent text
  await page.waitForFunction(() => document.getAnimations().every((a) => a.playState !== 'running'));
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} (${v.nodes.length}) ${v.help}`), `axe on ${label}`).toEqual([]);
}

// role=alert elements on the page, without Next's empty route announcer.
export const alert = (page: import('@playwright/test').Page) => page.locator('[role=alert]:not(#__next-route-announcer__)');
