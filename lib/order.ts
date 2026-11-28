// Ordering with fractional positions: moving one thing changes one number, not the whole list.
// Used for items inside a group, groups on a board and columns on a board. The database column is
// `position double precision` (see the migration), so the same rule works there.
export interface Ordered { id: string; position: number }
const MIN_GAP = 1e-6;

/**
 * Where does `movingId` get a new position if it is dropped just before `beforeId` (null = at the end)?
 * Returns only the entries that change. An empty result means "already there".
 * `list` may or may not contain the moving item (it does not when moving into another group).
 * If two neighbours have run out of room between them, the list is renumbered 1..n.
 */
export function reorder(list: Ordered[], movingId: string, beforeId: string | null): Map<string, number> {
  const sorted = [...list].sort((a, b) => a.position - b.position);
  const rest = sorted.filter((x) => x.id !== movingId);
  let idx = beforeId === null ? rest.length : rest.findIndex((x) => x.id === beforeId);
  if (idx < 0) idx = rest.length;                       // unknown target: put it last rather than lose it
  const out = new Map<string, number>();
  const cur = sorted.findIndex((x) => x.id === movingId);
  if (cur === idx) return out;                          // dropped where it already is
  const prev = rest[idx - 1], next = rest[idx];
  if (prev && next && next.position - prev.position < MIN_GAP) {
    const final = [...rest.slice(0, idx), { id: movingId, position: 0 }, ...rest.slice(idx)];
    final.forEach((x, i) => { if (x.id === movingId || x.position !== i + 1) out.set(x.id, i + 1); });
    return out;
  }
  out.set(movingId, prev && next ? (prev.position + next.position) / 2 : prev ? prev.position + 1 : next ? next.position - 1 : 1);
  return out;
}

/** The id to drop before so that `id` moves one step (-1 up/left, +1 down/right). null = end, undefined = cannot move. */
export function stepTarget(list: Ordered[], id: string, delta: -1 | 1): string | null | undefined {
  const s = [...list].sort((a, b) => a.position - b.position);
  const i = s.findIndex((x) => x.id === id);
  if (i < 0) return undefined;
  if (delta < 0) return i === 0 ? undefined : s[i - 1].id;
  return i === s.length - 1 ? undefined : (s[i + 2]?.id ?? null);
}
