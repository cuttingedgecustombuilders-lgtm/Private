import type { State } from './types';

// Search across every board: board names and descriptions, item and subitem names, and the text in text columns.
// Case and accents are ignored ("cafe" finds "Café"), every word you type has to match, and results are ranked:
// a name that starts with what you typed first, then a word that starts with it, then anywhere in the name, then text columns.
export const norm = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export interface Hit { kind: 'board' | 'item' | 'subitem'; id: string; boardId: string; title: string; context: string; matchedIn: string | null; score: number }

function score(title: string, terms: string[], extra: string[] = []): { s: number; field: string | null } | null {
  const t = norm(title);
  const hay = [t, ...extra.map(norm)];
  if (!terms.every((w) => hay.some((h) => h.includes(w)))) return null;
  const inName = terms.every((w) => t.includes(w));
  if (!inName) return { s: 10, field: 'text' };                                  // matched only through a text column
  const q = terms.join(' ');
  if (t.startsWith(q)) return { s: 100, field: null };
  if (terms.every((w) => t.split(/[^\p{L}\p{N}]+/u).some((x) => x.startsWith(w)))) return { s: 60, field: null };
  return { s: 30, field: null };
}

export function search(s: State, query: string, limits = { boards: 6, items: 20 }): { boards: Hit[]; items: Hit[] } {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  if (terms.length === 0) return { boards: [], items: [] };
  const multi = s.workspaces.length > 1;
  const wsName = (id: string) => s.workspaces.find((w) => w.id === id)?.name ?? '';
  const boards: Hit[] = [];
  for (const b of s.boards) {
    const r = score(b.name, terms, [b.description]);
    if (r) boards.push({ kind: 'board', id: b.id, boardId: b.id, title: b.name, context: multi ? wsName(b.workspaceId) : 'Board', matchedIn: r.field === 'text' ? 'description' : null, score: r.s });
  }
  const textCols = new Set(s.columns.filter((c) => c.type === 'text' || c.type === 'long_text').map((c) => c.id));
  const items: Hit[] = [];
  for (const i of s.items) {
    const board = s.boards.find((b) => b.id === i.boardId);
    if (!board) continue;
    const extras: string[] = [];
    const titles: Record<string, string> = {};
    for (const c of s.columns) if (c.boardId === i.boardId && textCols.has(c.id)) { const v = s.cells[`${i.id}:${c.id}`]; if (typeof v === 'string' && v) { extras.push(v); titles[v] = c.title; } }
    const r = score(i.name, terms, extras);
    if (!r) continue;
    const parent = i.parentId ? s.items.find((p) => p.id === i.parentId) : null;
    const where = `${board.name}${multi ? ` · ${wsName(board.workspaceId)}` : ''}`;
    let matchedIn: string | null = null;
    if (r.field === 'text') matchedIn = titles[extras.find((e) => terms.every((w) => norm(e).includes(w))) ?? extras[0]] ?? 'text';
    items.push({ kind: parent ? 'subitem' : 'item', id: i.id, boardId: i.boardId, title: i.name, context: parent ? `Subitem of ${parent.name} · ${where}` : `${where} · ${s.groups.find((g) => g.id === i.groupId)?.title ?? ''}`, matchedIn, score: r.s });
  }
  const by = (a: Hit, b: Hit) => b.score - a.score || a.title.localeCompare(b.title);
  return { boards: boards.sort(by).slice(0, limits.boards), items: items.sort(by).slice(0, limits.items) };
}

/** Splits text so the parts that match the typed words can be shown in bold, without ever building HTML from it. */
export function segments(text: string, query: string): { text: string; hit: boolean }[] {
  const terms = norm(query).split(/\s+/).filter(Boolean);
  const n = norm(text);
  if (n.length !== text.length || terms.length === 0) return [{ text, hit: false }];   // accents that change length: skip the bold, keep the text
  const mark = new Array(text.length).fill(false);
  for (const w of terms) for (let i = n.indexOf(w); i >= 0; i = n.indexOf(w, i + w.length)) for (let k = i; k < i + w.length; k++) mark[k] = true;
  const out: { text: string; hit: boolean }[] = [];
  for (let i = 0; i < text.length; i++) { const last = out[out.length - 1]; if (last && last.hit === mark[i]) last.text += text[i]; else out.push({ text: text[i], hit: mark[i] }); }
  return out;
}
