import type { Column, Item, State } from './types';

// Export a board to CSV: the board's own words, readable in any spreadsheet.
// - RFC 4180 quoting; rows end with CRLF; a UTF-8 byte order mark so Excel reads accents and emoji correctly.
// - Text that starts with = + - @ (or a tab or carriage return) is prefixed with an apostrophe so a spreadsheet never
//   runs it as a formula (CSV injection). Real numbers are written as numbers, never touched.
const DANGEROUS = /^[=+\-@\t\r]/;

export function csvCell(v: string | number | null | undefined): string {
  if (v === null || v === undefined) return '';
  let t = typeof v === 'number' ? String(v) : v;
  if (typeof v === 'string' && DANGEROUS.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
}
export const toCsv = (rows: (string | number | null | undefined)[][]) => `﻿${rows.map((r) => r.map(csvCell).join(',')).join('\r\n')}\r\n`;

function cellText(s: State, col: Column, item: Item): string | number | null {
  const v = s.cells[`${item.id}:${col.id}`];
  if (v === null || v === undefined || v === '') return null;
  switch (col.type) {
    case 'status': return col.settings.labels?.find((l) => l.id === v)?.name ?? null;
    case 'people': return Array.isArray(v) ? v.map((id) => s.users.find((u) => u.id === id)?.name).filter(Boolean).join('; ') || null : null;
    case 'timeline': return Array.isArray(v) && v.length === 2 ? `${v[0]} to ${v[1]}` : null;
    case 'numbers': return typeof v === 'number' ? v : null;
    default: return typeof v === 'string' ? v : null;     // date (YYYY-MM-DD), text, long text
  }
}

/** One row per item (subitems follow their parent and say who it is), every column of the board, board order. */
export function boardCsv(s: State, boardId: string): string {
  const cols = s.columns.filter((c) => c.boardId === boardId).sort((a, b) => a.position - b.position);
  const groups = s.groups.filter((g) => g.boardId === boardId).sort((a, b) => a.position - b.position);
  const items = s.items.filter((i) => i.boardId === boardId);
  const header = ['Group', 'Item', 'Parent item', ...cols.map((c) => c.title)];
  const rows: (string | number | null)[][] = [header];
  for (const g of groups) {
    const tops = items.filter((i) => i.groupId === g.id && !i.parentId).sort((a, b) => a.position - b.position);
    for (const t of tops) {
      rows.push([g.title, t.name, '', ...cols.map((c) => cellText(s, c, t))]);
      for (const k of items.filter((i) => i.parentId === t.id).sort((a, b) => a.position - b.position)) rows.push([g.title, k.name, t.name, ...cols.map((c) => cellText(s, c, k))]);
    }
  }
  return toCsv(rows);
}

export const csvFileName = (boardName: string, now = new Date()) =>
  `${boardName.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'board'}-${now.toISOString().slice(0, 10)}.csv`;
