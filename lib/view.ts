import type { Column, Item, State, Tone } from './types';

// Per-board view settings: filters, sort and search. Held in the board page, not saved yet.
export interface ViewSettings {
  search: string;
  statusIds: string[];
  personIds: string[];
  sortColId: string | null;
  sortDir: 'asc' | 'desc';
  groupBy: string | null;            // id of a status, people or date column; null = the board's own groups
}
export const emptyView: ViewSettings = { search: '', statusIds: [], personIds: [], sortColId: null, sortDir: 'asc', groupBy: null };

export function activeFilterCount(v: ViewSettings) {
  return (v.search.trim() ? 1 : 0) + (v.statusIds.length ? 1 : 0) + (v.personIds.length ? 1 : 0);
}

export function applyView(items: Item[], s: State, cols: Column[], v: ViewSettings): Item[] {
  const statusCol = cols.find((c) => c.type === 'status');
  const peopleCols = cols.filter((c) => c.type === 'people');
  const q = v.search.trim().toLowerCase();
  // a status filter that points at a label that no longer exists is ignored, not allowed to hide everything
  const known = new Set((statusCol?.settings.labels ?? []).map((l) => l.id));
  const statusIds = v.statusIds.filter((id) => known.has(id));
  let out = items.filter((i) => {
    if (q && !i.name.toLowerCase().includes(q)) return false;
    if (statusIds.length && statusCol) {
      const val = s.cells[`${i.id}:${statusCol.id}`];
      if (typeof val !== 'string' || !statusIds.includes(val)) return false;
    }
    if (v.personIds.length) {
      const ids = peopleCols.flatMap((c) => { const x = s.cells[`${i.id}:${c.id}`]; return Array.isArray(x) ? x : []; });
      if (!v.personIds.some((p) => ids.includes(p))) return false;
    }
    return true;
  });
  out = [...out].sort((a, b) => a.position - b.position);
  const sc = cols.find((c) => c.id === v.sortColId);
  if (sc) {
    const key = (i: Item) => {
      const x = s.cells[`${i.id}:${sc.id}`];
      if (sc.type === 'status') return sc.settings.labels?.findIndex((l) => l.id === x) ?? -1;
      if (Array.isArray(x)) return sc.type === 'timeline' ? x[0] ?? '' : s.users.find((u) => u.id === x[0])?.name ?? '';
      return x ?? '';
    };
    const dir = v.sortDir === 'asc' ? 1 : -1;
    out.sort((a, b) => {
      const ka = key(a), kb = key(b);
      const ea = ka === '' || ka === -1 || ka === null, eb = kb === '' || kb === -1 || kb === null;
      if (ea && eb) return 0;
      if (ea) return 1; // empty values sink to the bottom whichever way you sort
      if (eb) return -1;
      return (ka < kb ? -1 : ka > kb ? 1 : 0) * dir;
    });
  }
  return out;
}

// ---- group by a column ----
export interface VGroup { key: string; title: string; tone: Tone; items: Item[] }
const DAY = 24 * 3600 * 1000;
const isoDay = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/**
 * Splits already filtered and sorted items into groups by a status, people or date column.
 * People: an item with two owners shows under both. Date: Past, Today, Next 7 days, Later, No date.
 * Empty groups are left out. Returns null when there is nothing valid to group by.
 */
export function groupItems(items: Item[], s: State, cols: Column[], groupBy: string | null, now = new Date()): VGroup[] | null {
  const col = cols.find((c) => c.id === groupBy && (c.type === 'status' || c.type === 'people' || c.type === 'date'));
  if (!col) return null;
  const val = (i: Item) => s.cells[`${i.id}:${col.id}`];
  const out: VGroup[] = [];
  const add = (key: string, title: string, tone: Tone, list: Item[]) => { if (list.length) out.push({ key, title, tone, items: list }); };
  if (col.type === 'status') {
    for (const l of col.settings.labels ?? []) add(l.id, l.name, l.tone, items.filter((i) => val(i) === l.id));
    add('none', 'No status', 'slate', items.filter((i) => !(col.settings.labels ?? []).some((l) => l.id === val(i))));
  } else if (col.type === 'people') {
    const owners = (i: Item) => { const v = val(i); return Array.isArray(v) ? v.filter((u) => s.users.some((x) => x.id === u)) : []; };
    for (const u of s.users) add(u.id, u.name, u.tone, items.filter((i) => owners(i).includes(u.id)));
    add('none', 'Unassigned', 'slate', items.filter((i) => owners(i).length === 0));
  } else {
    const today = isoDay(now), week = isoDay(new Date(now.getTime() + 7 * DAY));
    const d = (i: Item) => { const v = val(i); return typeof v === 'string' && v ? v : null; };
    add('past', 'Past', 'coral', items.filter((i) => d(i) && d(i)! < today));
    add('today', 'Today', 'teal', items.filter((i) => d(i) === today));
    add('week', 'Next 7 days', 'amber', items.filter((i) => d(i) && d(i)! > today && d(i)! <= week));
    add('later', 'Later', 'sky', items.filter((i) => d(i) && d(i)! > week));
    add('none', 'No date', 'slate', items.filter((i) => !d(i)));
  }
  return out;
}
