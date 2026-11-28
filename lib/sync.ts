// What travels between a browser and the office server: only what changed, not the whole workspace.
// Shared by both sides, so it imports nothing from the server or the browser.
import type { CellValue, State } from './types';

export const COLLS = ['workspaces', 'users', 'boards', 'groups', 'columns', 'items', 'forms', 'savedViews', 'members', 'automations', 'notifications', 'updates', 'activity'] as const;
export type Coll = (typeof COLLS)[number];
type Row = { id: string } & Record<string, unknown>;

export interface Patch {
  upsert?: Partial<Record<Coll, Row[]>>;
  remove?: Partial<Record<Coll, string[]>>;
  cells?: { set?: Record<string, CellValue>; remove?: string[] };
}

export const isEmptyPatch = (p: Patch | null): boolean => {
  if (!p) return true;
  const n = (o?: Record<string, unknown[]>) => Object.values(o ?? {}).reduce((t, a) => t + a.length, 0);
  return n(p.upsert) + n(p.remove) + Object.keys(p.cells?.set ?? {}).length + (p.cells?.remove?.length ?? 0) === 0;
};

// What differs between two states. The store keeps unchanged rows as the same object, so comparing by reference is enough
// and a changed row is detected without comparing its contents.
export function diffState(prev: State, next: State): Patch | null {
  const patch: Patch = {};
  for (const c of COLLS) {
    const a = prev[c] as unknown as Row[], b = next[c] as unknown as Row[];
    if (a === b) continue;
    const before = new Map(a.map((r) => [r.id, r]));
    const after = new Set<string>();
    for (const r of b) {
      after.add(r.id);
      if (before.get(r.id) !== r) (patch.upsert ??= {})[c] = [...((patch.upsert ??= {})[c] ?? []), r];
    }
    const gone = a.filter((r) => !after.has(r.id)).map((r) => r.id);
    if (gone.length) (patch.remove ??= {})[c] = gone;
  }
  if (prev.cells !== next.cells) {
    const set: Record<string, CellValue> = {}; const remove: string[] = [];
    for (const k of Object.keys(next.cells)) if (prev.cells[k] !== next.cells[k]) set[k] = next.cells[k];
    for (const k of Object.keys(prev.cells)) if (!(k in next.cells)) remove.push(k);
    if (Object.keys(set).length || remove.length) patch.cells = { ...(Object.keys(set).length ? { set } : {}), ...(remove.length ? { remove } : {}) };
  }
  return isEmptyPatch(patch) ? null : patch;
}

// Apply a patch to a state (used by the browser after the server confirms, and by tests).
export function applyPatch(state: State, patch: Patch): State {
  const out: State = { ...state };
  for (const c of COLLS) {
    const up = patch.upsert?.[c], rm = patch.remove?.[c];
    if (!up?.length && !rm?.length) continue;
    const rows = (state[c] as unknown as Row[]).filter((r) => !rm?.includes(r.id));
    for (const r of up ?? []) { const i = rows.findIndex((x) => x.id === r.id); if (i >= 0) rows[i] = r; else rows.push(r); }
    (out as unknown as Record<string, unknown>)[c] = rows;
  }
  if (patch.cells) {
    const cells = { ...state.cells };
    for (const k of patch.cells.remove ?? []) delete cells[k];
    Object.assign(cells, patch.cells.set ?? {});
    out.cells = cells;
  }
  return out;
}
