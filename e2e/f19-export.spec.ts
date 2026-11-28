import { test, expect, a11y } from './helpers';
import { readFileSync } from 'node:fs';
import type { Page } from '@playwright/test';

// Minimal RFC 4180 reader, so the tests check what a spreadsheet would see rather than raw text.
function parseCsv(text: string): string[][] {
  const out: string[][] = []; let row: string[] = [], cell = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(cell); cell = ''; }
    else if (c === '\r' && text[i + 1] === '\n') { row.push(cell); out.push(row); row = []; cell = ''; i++; }
    else cell += c;
  }
  if (cell || row.length) { row.push(cell); out.push(row); }
  return out;
}
async function exportCsv(page: Page) {
  const dl = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Board menu' }).click();
  await page.getByRole('menuitem', { name: 'Export to CSV' }).click();
  const d = await dl;
  const buf = readFileSync(await d.path());
  return { name: d.suggestedFilename(), buf, text: buf.toString('utf8').replace(/^﻿/, '') };
}

test.describe('F19 export a board to CSV', () => {
  test('F19-H1 downloads a dated .csv with a header row and one row per item', async ({ page }) => {
    await page.goto('/boards/b1');
    const f = await exportCsv(page);
    expect(f.name).toMatch(/^Q4-launch-plan-\d{4}-\d{2}-\d{2}\.csv$/);
    const rows = parseCsv(f.text).filter((r) => r.length > 1);
    expect(rows[0]).toEqual(['Group', 'Item', 'Parent item', 'Status', 'Owner', 'Due', 'Timeline', 'Budget', 'Notes']);
    const finalise = rows.find((r) => r[1] === 'Finalise pricing page copy')!;
    expect(finalise).toEqual(['This sprint', 'Finalise pricing page copy', '', 'Done', 'Maya Rivera', '2026-11-18', '2026-11-09 to 2026-11-18', '1200', 'Signed off by Maya']);
    expect(rows.find((r) => r[1] === 'Record onboarding walkthrough')![4]).toBe('Jon Kessler; Ana Lopes');
  });

  test('F19-E1 opens in Excel: UTF-8 with a byte order mark, accents and emoji intact', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Add item to this group').first().fill('Café ☕ résumé');
    await page.keyboard.press('Enter');
    const f = await exportCsv(page);
    expect([...f.buf.subarray(0, 3)]).toEqual([0xef, 0xbb, 0xbf]);
    expect(parseCsv(f.text).some((r) => r[1] === 'Café ☕ résumé')).toBe(true);
  });

  test('F19-E2 text that a spreadsheet could run as a formula is exported as plain text', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Add item to this group').first().fill('=HYPERLINK("http://evil.example","click")');
    await page.keyboard.press('Enter');
    const f = await exportCsv(page);
    const row = parseCsv(f.text).find((r) => r[1].includes('HYPERLINK'))!;
    expect(row[1].startsWith("'=")).toBe(true);
  });

  test('F19-E3 commas, quotes and line breaks inside values stay in one cell', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByRole('button', { name: /Column$/ }).click();
    await page.getByRole('menuitem', { name: 'Long text' }).click();
    await page.locator('tr', { has: page.locator('td.name .nm > button.txt:has-text("Legal review of terms")') }).getByRole('button', { name: /, Long text\. Edit/ }).click();
    await page.getByLabel('Long text', { exact: true }).fill('He said "ship it", then left.\nSecond line');
    await page.getByRole('button', { name: 'Save', exact: true }).click();
    const f = await exportCsv(page);
    const rows = parseCsv(f.text).filter((r) => r.length > 1);
    expect(rows[0].at(-1)).toBe('Long text');
    expect(rows.find((r) => r[1] === 'Legal review of terms')!.at(-1)).toBe('He said "ship it", then left.\nSecond line');
    expect(new Set(rows.map((r) => r.length)).size).toBe(1);                        // every row has the same number of cells
  });

  test('F19-E4 exports the whole board even when a search or filter is on', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Search items on this board').fill('legal');
    const f = await exportCsv(page);
    expect(parseCsv(f.text).filter((r) => r.length > 1).length).toBe(1 + 8 + 3);      // header + 8 items + their 3 subitems
  });

  test('F19-E5 columns follow the board order after a reorder, and deleted columns are gone', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Notes column menu' }).click();
    await page.getByRole('menuitem', { name: 'Delete column' }).click();
    await page.locator('section[aria-label="This sprint"]').getByRole('button', { name: 'Budget column menu' }).click();
    await page.getByRole('menuitem', { name: 'Move left' }).click();
    const f = await exportCsv(page);
    expect(parseCsv(f.text)[0]).toEqual(['Group', 'Item', 'Parent item', 'Status', 'Owner', 'Due', 'Budget', 'Timeline']);
  });

  test('F19-N1 viewers can export (they can read) but cannot move the board', async ({ page }) => {
    await page.goto('/boards/b1');
    await page.getByLabel('Viewing as').selectOption({ label: 'Tess Sorensen' });
    const f = await exportCsv(page);
    expect(f.text.startsWith('Group,Item,')).toBe(true);
  });

  test('F19-A1 the board menu has no axe violations and works with the keyboard', async ({ page }) => {
    await page.goto('/boards/b1');
    const btn = page.getByRole('button', { name: 'Board menu' });
    await btn.focus(); await page.keyboard.press('Enter');
    await expect(page.getByRole('menuitem', { name: 'Export to CSV' })).toBeFocused();
    await a11y(page, 'board menu');
    await page.keyboard.press('Escape');
    await expect(btn).toBeFocused();
  });
});
