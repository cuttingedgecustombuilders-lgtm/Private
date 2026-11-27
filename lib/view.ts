import type { Column, Item, State } from './types';

// Per-board view settings: filters, sort and search. Held in the board page, not saved yet.
export interface ViewSettings {
  search: string;
  statusIds: string[];
  personIds: string[];
  sortColId: string | null;
  sortDir: 'asc' | 'desc';
}
export const emptyView: ViewSettings = { search: '', statusIds: [], personIds: [], sortColId: null, sortDir: 'asc' };

export function activeFilterCount(v: ViewSettings) {
  return (v.search.trim() ? 1 : 0) + (v.statusIds.length ? 1 : 0) + (v.personIds.length ? 1 : 0);
}

export function applyView(items: Item[], s: State, cols: Column[], v: ViewSettings): Item[] {
  const statusCol = cols.find((c) => c.type === 'status');
  const peopleCols = cols.filter((c) => c.type === 'people');
  const q = v.search.trim().toLowerCase();
  let out = items.filter((i) => {
    if (q && !i.name.toLowerCase().includes(q)) return false;
    if (v.statusIds.length && statusCol) {
      const val = s.cells[`${i.id}:${statusCol.id}`];
      if (typeof val !== 'string' || !v.statusIds.includes(val)) return false;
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
