import 'server-only';
import type { Db } from './db';
import { tx, bumpRev, getRev } from './db';
import type { Actor } from './auth';
import { COLLS, type Coll, type Patch } from '../../sync';
import type { CellValue, State, Role } from '../../types';
import { seed } from '../../seed';

export const MAX_PATCH_BYTES = 2_000_000;
const MAX_ROWS = 2000;
const OPEN: Role[] = ['admin', 'member'];
type Row = { id: string } & Record<string, unknown>;

// Everyone in the office sees the same boards; this builds that shared state. `currentUserId` is whoever is asking.
export function loadState(db: Db, actor: Actor): State {
  const base = seed();
  const out = { ...base, currentUserId: actor.userId } as unknown as Record<string, unknown>;
  for (const c of COLLS) out[c] = [];
  for (const r of db.prepare('SELECT coll, json FROM entities').all() as { coll: Coll; json: string }[]) (out[r.coll] as unknown[]).push(JSON.parse(r.json));
  const cells: Record<string, CellValue> = {};
  for (const r of db.prepare('SELECT key, json FROM cells').all() as { key: string; json: string }[]) cells[r.key] = JSON.parse(r.json);
  out.cells = cells;
  const ws = out.workspaces as { id: string }[];
  out.currentWorkspaceId = ws[0]?.id ?? '';
  Object.assign(out, { plan: 'pro', seats: 5, annual: false });
  return out as unknown as State;
}

export function cellValid(v: unknown): v is CellValue {
  return v === null || typeof v === 'number' || (typeof v === 'string' && v.length <= 20_000) || (Array.isArray(v) && v.length <= 200 && v.every((x) => typeof x === 'string' && x.length <= 200));
}

export type ApplyResult = { ok: true; rev: number } | { ok: false; status: 400 | 403; error: string };

// Who may change what. Viewers and guests change nothing except marking their own notifications read.
function allowed(db: Db, actor: Actor, coll: Coll, row: Row | null, id: string, removing: boolean): string | null {
  const open = OPEN.includes(actor.role);
  const own = (r: Row | null) => !!r && r.userId === actor.userId;
  const existing = (): Row | null => { const x = db.prepare('SELECT json FROM entities WHERE coll=? AND id=?').get(coll, id) as { json: string } | undefined; return x ? JSON.parse(x.json) : null; };
  switch (coll) {
    case 'members': return actor.role === 'admin' ? null : 'Only admins can change who has access.';
    case 'users': return actor.role === 'admin' || (open && id === actor.userId && !removing) ? null : 'You can only change your own profile.';
    case 'notifications': {
      const cur = existing();
      if (cur) return own(cur) ? null : 'That notification belongs to someone else.';
      return open && !removing ? null : 'You have view-only access.';
    }
    case 'updates': if (!open) return 'You have view-only access.'; if (row && row.authorId !== actor.userId) return 'Updates are posted as yourself.'; return null;
    case 'activity': if (!open) return 'You have view-only access.'; if (row && row.userId !== actor.userId && row.userId !== 'system') return 'Activity is recorded as yourself.'; return null;
    default: return open ? null : 'You have view-only access.';
  }
}

export function applyChanges(db: Db, actor: Actor, patch: Patch): ApplyResult {
  if (JSON.stringify(patch).length > MAX_PATCH_BYTES) return { ok: false, status: 400, error: 'That change is too large.' };
  const known = new Set<string>(COLLS);
  for (const k of [...Object.keys(patch.upsert ?? {}), ...Object.keys(patch.remove ?? {})]) if (!known.has(k)) return { ok: false, status: 400, error: `Unknown collection ${k}.` };
  try {
    return tx(db, () => {
      const open = OPEN.includes(actor.role);
      let n = 0;
      for (const c of COLLS) {
        for (const row of patch.upsert?.[c] ?? []) {
          if (!row || typeof row.id !== 'string' || !row.id || row.id.length > 100) throw new Bad(400, 'Every row needs an id.');
          if (++n > MAX_ROWS) throw new Bad(400, 'That change touches too many rows.');
          const why = allowed(db, actor, c, row, row.id, false); if (why) throw new Bad(403, why);
          db.prepare('INSERT OR REPLACE INTO entities (coll, id, json) VALUES (?, ?, ?)').run(c, row.id, JSON.stringify(row));
        }
        for (const id of patch.remove?.[c] ?? []) {
          if (typeof id !== 'string') throw new Bad(400, 'Bad id.');
          if (++n > MAX_ROWS) throw new Bad(400, 'That change touches too many rows.');
          const why = allowed(db, actor, c, null, id, true); if (why) throw new Bad(403, why);
          db.prepare('DELETE FROM entities WHERE coll=? AND id=?').run(c, id);
        }
      }
      const cs = patch.cells;
      if (cs) {
        if (!open && (Object.keys(cs.set ?? {}).length || cs.remove?.length)) throw new Bad(403, 'You have view-only access.');
        for (const [k, v] of Object.entries(cs.set ?? {})) {
          if (!/^[\w-]+:[\w-]+$/.test(k) || !cellValid(v)) throw new Bad(400, 'That value is not allowed.');
          if (++n > MAX_ROWS * 5) throw new Bad(400, 'That change touches too many rows.');
          db.prepare('INSERT OR REPLACE INTO cells (key, json) VALUES (?, ?)').run(k, JSON.stringify(v));
        }
        for (const k of cs.remove ?? []) db.prepare('DELETE FROM cells WHERE key=?').run(String(k));
      }
      return n === 0 && !cs ? { ok: true as const, rev: getRev(db) } : { ok: true as const, rev: bumpRev(db) };
    });
  } catch (e) {
    if (e instanceof Bad) return { ok: false, status: e.status, error: e.message };
    throw e;
  }
}
class Bad extends Error { constructor(public status: 400 | 403, message: string) { super(message); } }
