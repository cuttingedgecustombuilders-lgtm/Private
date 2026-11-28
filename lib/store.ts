'use client';
// Fake data layer. Function signatures are async and shaped like the server actions in
// replica/architecture.md, so swapping in Supabase (replica-backend) changes no screen code.
import { useSyncExternalStore } from 'react';
import { seed } from './seed';
import { PLAN_INFO } from './plans';
import { reorder } from './order';
import { validateLabels } from './labels';
import { diffState, type Patch } from './sync';
import type { Workspace, SavedView, SavedViewSettings, StatusLabel, FormConfig, Plan, Action, Automation, Board, CellValue, Member, Notification, Role, Trigger, Column, ColumnType, Group, Item, State, Tone, Update } from './types';

const KEY = 'weekly-horse:v2';
// Office mode: the data lives on the office server, shared by everyone who signs in. Otherwise it stays in this browser (the demo).
export const OFFICE = process.env.NEXT_PUBLIC_WH_MODE === 'office';
const blank = (): State => ({ ...seed(), workspaces: [], users: [], boards: [], groups: [], columns: [], items: [], cells: {}, forms: [], savedViews: [], members: [], automations: [], notifications: [], updates: [], activity: [], currentWorkspaceId: '', currentUserId: '', plan: 'pro' });
let state: State = OFFICE ? blank() : seed();
const serverState = state;
const listeners = new Set<() => void>();
let loaded = false;

function emit() {
  if (OFFICE) queueChanges();
  else try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
function loadFromStorage() {
  if (OFFICE || loaded || typeof window === 'undefined') return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = { ...seed(), ...(JSON.parse(raw) as Partial<State>) } as State;
  } catch { /* ignore corrupt or unavailable storage */ }
}
// Load saved data as soon as the module runs in the browser, so pages that only call actions
// (sign in, onboarding, forms) never write a stale copy over what was saved.
loadFromStorage();
// Other tabs write to the same saved copy; pick their changes up so two tabs never drift apart.
if (typeof window !== 'undefined' && !OFFICE) {
  window.addEventListener('storage', (e) => {
    if (e.key !== KEY || !e.newValue) return;
    try { state = { ...seed(), ...(JSON.parse(e.newValue) as Partial<State>) } as State; listeners.forEach((l) => l()); } catch { /* ignore */ }
  });
}

// ---- office sync -------------------------------------------------------------------------------
// Every change is sent to the server as a small patch, in order. Every 2 seconds the browser asks whether anyone else changed
// something and, if nobody is mid-edit here, takes the server's copy. Two people editing different things never collide.
export type OfficePhase = 'loading' | 'setup' | 'signed-out' | 'ready';
export interface OfficeStatus { phase: OfficePhase; role: Role | null; error: string; offline: boolean }
let status: OfficeStatus = { phase: 'loading', role: null, error: '', offline: false };
const serverStatus = status;
const setStatus = (p: Partial<OfficeStatus>) => { status = { ...status, ...p }; listeners.forEach((l) => l()); };
export function useOfficeStatus(): OfficeStatus { return useSyncExternalStore(subscribe, () => status, () => serverStatus); }

let lastEmitted: State = state;
let rev = -1;
let seq = 0;                 // counts local changes, so a server copy that arrives after one is not applied over it
const outbox: Patch[] = [];
let flushing = false;
let timer: ReturnType<typeof setInterval> | null = null;

function queueChanges() {
  const p = diffState(lastEmitted, state);
  lastEmitted = state;
  if (!p) return;
  seq++; outbox.push(p); void flush();
}
async function flush() {
  if (flushing) return;
  flushing = true;
  while (outbox.length) {
    const patch = outbox[0]!;
    try {
      const r = await fetch('/api/office/changes', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ patch }) });
      if (r.status === 401) { outbox.length = 0; setStatus({ phase: 'signed-out', error: 'You were signed out. Sign in again.' }); break; }
      if (!r.ok) {
        const j = (await r.json().catch(() => ({}))) as { error?: string };
        outbox.length = 0;                                                   // the server refused: drop local edits and show the real data
        setStatus({ error: j.error ?? 'That change could not be saved.', offline: false });
        await pull(true);
        break;
      }
      outbox.shift(); setStatus({ offline: false, error: '' });
    } catch { setStatus({ offline: true }); break; }                    // the office server cannot be reached: keep the change and retry
  }
  flushing = false;
  if (outbox.length && status.offline) setTimeout(() => void flush(), 3000);
}
function adopt(next: State) {
  const keepWs = state.workspaces.some((w) => w.id === state.currentWorkspaceId) ? state.currentWorkspaceId : '';
  state = { ...next, currentWorkspaceId: next.workspaces.some((w) => w.id === keepWs) ? keepWs : (next.workspaces[0]?.id ?? '') };
  lastEmitted = state;
}
async function pull(force = false) {
  if (!force && (flushing || outbox.length)) return;
  const at = seq;
  try {
    const r = await fetch(`/api/office/state?since=${force ? -1 : rev}`, { cache: 'no-store' });
    if (r.status === 401) { setStatus({ phase: 'signed-out' }); return; }
    if (!r.ok) throw new Error('bad');
    const j = (await r.json()) as { rev: number; state?: State; unchanged?: boolean };
    if (status.offline) setStatus({ offline: false });
    if (j.unchanged || !j.state) return;
    if (!force && (seq !== at || flushing || outbox.length)) return;        // something changed here meanwhile; the next check will catch up
    rev = j.rev; adopt(j.state); listeners.forEach((l) => l());
  } catch { setStatus({ offline: true }); }
}
export async function startOffice() {
  if (!OFFICE || typeof window === 'undefined') return;
  try {
    const me = (await (await fetch('/api/office/me', { cache: 'no-store' })).json()) as { needsSetup: boolean; signedIn: boolean; role: Role | null };
    if (me.needsSetup) { setStatus({ phase: 'setup', role: null }); return; }
    if (!me.signedIn) { setStatus({ phase: 'signed-out', role: null }); return; }
    outbox.length = 0; rev = -1;
    await pull(true);
    setStatus({ phase: 'ready', role: me.role, error: '', offline: false });
    if (!timer) timer = setInterval(() => { if (status.phase === 'ready') void pull(); }, 2000);
  } catch { setStatus({ phase: 'loading', offline: true }); setTimeout(() => void startOffice(), 3000); }
}
export const refreshOffice = () => pull(true);
export async function officeSignOut() {
  await fetch('/api/office/logout', { method: 'POST' }).catch(() => undefined);
  outbox.length = 0; state = blank(); lastEmitted = state; rev = -1;
  setStatus({ phase: 'signed-out', role: null, error: '' });
}
if (OFFICE && typeof window !== 'undefined') void startOffice();
function subscribe(l: () => void) {
  listeners.add(l);
  return () => listeners.delete(l);
}

// Who may change things. Viewers and guests read only. The check lives here, in the data layer,
// so no screen can skip it; replica-backend moves the same rule into row level security.
export function canEdit(s: State): boolean {
  const role = s.members.find((m) => m.userId === s.currentUserId)?.role;
  return role === 'admin' || role === 'member';
}
function editable() { return canEdit(state); }
export function useCanEdit(): boolean {
  return canEdit(useStore());
}
export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
const wait = () => Promise.resolve();

export async function resetDemo() { state = seed(); emit(); await wait(); }

export { FREE_BOARD_LIMIT, PLAN_INFO } from './plans';
type BoardResult = { ok: true; board: Board } | { ok: false; error: string };
function limitError(): string | null {
  const lim = PLAN_INFO[state.plan].boards;
  return lim !== null && state.boards.length >= lim ? `The ${PLAN_INFO[state.plan].name} plan allows ${lim} boards. Upgrade when you need more.` : null;
}
export type TemplateKind = 'blank' | 'project' | 'pipeline' | 'content';
export async function createBoard(name: string, tone: Tone = 'teal', kind: TemplateKind = 'blank'): Promise<BoardResult> {
  if (!editable()) return { ok: false, error: 'You have view-only access, so you cannot create boards.' };
  const err = limitError();
  if (err) return { ok: false, error: err };
  const id = uid('b');
  const wsId = state.workspaces.some((w) => w.id === state.currentWorkspaceId) ? state.currentWorkspaceId : state.workspaces[0].id;
  const board: Board = { id, workspaceId: wsId, name, description: '', tone };
  const L = (n: string, t: Tone) => ({ id: uid('l'), name: n, tone: t });
  const labelsFor = kind === 'pipeline' ? [L('New lead', 'sky'), L('Talking', 'amber'), L('Proposal sent', 'violet'), L('Won', 'sage'), L('Lost', 'coral')]
    : kind === 'content' ? [L('Idea', 'slate'), L('Drafting', 'amber'), L('In review', 'violet'), L('Scheduled', 'sky'), L('Published', 'sage')]
    : [L('Not started', 'slate'), L('Working on it', 'amber'), L('Stuck', 'coral'), L('Done', 'sage')];
  const groupTitles = kind === 'pipeline' ? ['Active deals', 'Closed'] : kind === 'content' ? ['This month', 'Backlog'] : kind === 'project' ? ['To do', 'In progress', 'Done'] : ['First group'];
  const tones: Tone[] = ['sky', 'amber', 'sage', 'violet'];
  const cols: Column[] = [
    { id: uid('c'), boardId: id, type: 'status', title: kind === 'pipeline' ? 'Stage' : 'Status', settings: { labels: labelsFor }, position: 1 },
    { id: uid('c'), boardId: id, type: 'people', title: kind === 'pipeline' ? 'Rep' : 'Owner', settings: {}, position: 2 },
    { id: uid('c'), boardId: id, type: 'date', title: kind === 'pipeline' ? 'Close date' : kind === 'content' ? 'Publish date' : 'Due', settings: {}, position: 3 },
    ...(kind === 'pipeline' ? [{ id: uid('c'), boardId: id, type: 'numbers' as const, title: 'Deal value', settings: { unit: '$' }, position: 4 }] : []),
    ...(kind === 'project' ? [{ id: uid('c'), boardId: id, type: 'timeline' as const, title: 'Timeline', settings: {}, position: 4 }] : []),
  ];
  state = { ...state, boards: [...state.boards, board],
    groups: [...state.groups, ...groupTitles.map((title, i) => ({ id: uid('g'), boardId: id, title, tone: tones[i % tones.length], position: i + 1, collapsed: false }))],
    columns: [...state.columns, ...cols] };
  emit(); await wait(); return { ok: true, board };
}
export async function renameBoard(id: string, name: string) {
  state = { ...state, boards: state.boards.map((b) => (b.id === id ? { ...b, name } : b)) }; emit(); await wait();
}
export async function createGroup(boardId: string, title: string): Promise<Group> {
  if (!editable()) throw new Error('You have view-only access.');
  const pos = Math.max(0, ...state.groups.filter((g) => g.boardId === boardId).map((g) => g.position)) + 1;
  const tones: Tone[] = ['sage', 'sky', 'violet', 'amber', 'rose', 'teal', 'coral'];
  const g: Group = { id: uid('g'), boardId, title, tone: tones[pos % tones.length], position: pos, collapsed: false };
  state = { ...state, groups: [...state.groups, g] }; emit(); await wait(); return g;
}
export async function updateGroup(id: string, patch: Partial<Pick<Group, 'title' | 'collapsed'>>) {
  if (!editable()) return;
  state = { ...state, groups: state.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) }; emit(); await wait();
}
export async function createItem(boardId: string, groupId: string, name: string): Promise<Item> {
  if (!editable()) throw new Error('You have view-only access.');
  return insertItem(boardId, groupId, name);
}
// Unguarded: also used for public form answers, which come from people who are not signed in.
async function insertItem(boardId: string, groupId: string, name: string): Promise<Item> {
  const pos = Math.max(0, ...state.items.filter((i) => i.groupId === groupId && !i.parentId).map((i) => i.position)) + 1;
  const item: Item = { id: uid('i'), boardId, groupId, parentId: null, name, position: pos, createdAt: new Date().toISOString() };
  state = { ...state, items: [...state.items, item] };
  fire(boardId, item.id, { type: 'item_created' }, 0);
  emit(); await wait(); return item;
}
// ---- reordering (drag and keyboard both end up here) ----
export async function moveItem(itemId: string, groupId: string, beforeId: string | null) {
  if (!editable()) return;
  const item = state.items.find((i) => i.id === itemId);
  const group = state.groups.find((g) => g.id === groupId);
  if (!item || !group || group.boardId !== item.boardId || itemId === beforeId) return;
  if (item.parentId) return;                                      // subitems move with moveSubitem
  const upd = reorder(state.items.filter((i) => i.groupId === groupId && !i.parentId), itemId, beforeId);
  const changed = item.groupId !== groupId;
  if (!upd.size && !changed) return;
  state = { ...state,
    items: state.items.map((i) => (i.id === itemId ? { ...i, groupId, position: upd.get(i.id) ?? i.position } : i.parentId === itemId ? { ...i, groupId } : upd.has(i.id) ? { ...i, position: upd.get(i.id)! } : i)),
    activity: changed ? [...state.activity, log(itemId, `moved this item to "${group.title}"`)] : state.activity };
  emit(); await wait();
}
export async function moveGroup(groupId: string, beforeId: string | null) {
  if (!editable()) return;
  const g = state.groups.find((x) => x.id === groupId);
  if (!g || groupId === beforeId) return;
  const upd = reorder(state.groups.filter((x) => x.boardId === g.boardId), groupId, beforeId);
  if (!upd.size) return;
  state = { ...state, groups: state.groups.map((x) => (upd.has(x.id) ? { ...x, position: upd.get(x.id)! } : x)) };
  emit(); await wait();
}
export async function moveColumn(columnId: string, beforeId: string | null) {
  if (!editable()) return;
  const c = state.columns.find((x) => x.id === columnId);
  if (!c || columnId === beforeId) return;
  const upd = reorder(state.columns.filter((x) => x.boardId === c.boardId), columnId, beforeId);
  if (!upd.size) return;
  state = { ...state, columns: state.columns.map((x) => (upd.has(x.id) ? { ...x, position: upd.get(x.id)! } : x)) };
  emit(); await wait();
}
export async function renameItem(id: string, name: string) {
  if (!editable()) return;
  state = { ...state, items: state.items.map((i) => (i.id === id ? { ...i, name } : i)), activity: [...state.activity, log(id, `renamed the item to "${name}"`)] }; emit(); await wait();
}
export async function archiveItem(id: string) {
  if (!editable()) return;
  const gone = new Set([id, ...state.items.filter((i) => i.parentId === id).map((i) => i.id)]);   // a parent takes its subitems with it
  const cells = Object.fromEntries(Object.entries(state.cells).filter(([k]) => !gone.has(k.split(':')[0])));
  state = { ...state, items: state.items.filter((i) => !gone.has(i.id)), cells,
    updates: state.updates.filter((u) => !gone.has(u.itemId)), activity: state.activity.filter((a) => !gone.has(a.itemId)) };
  emit(); await wait();
}
// ---- subitems: one level, the board's own columns, always in the parent's group ----
export async function createSubitem(parentId: string, name: string): Promise<Item | null> {
  if (!editable()) throw new Error('You have view-only access.');
  const parent = state.items.find((i) => i.id === parentId);
  const n = name.trim();
  if (!parent || parent.parentId || !n) return null;                 // subitems cannot have subitems
  const pos = Math.max(0, ...state.items.filter((i) => i.parentId === parentId).map((i) => i.position)) + 1;
  const item: Item = { id: uid('i'), boardId: parent.boardId, groupId: parent.groupId, parentId, name: n, position: pos, createdAt: new Date().toISOString() };
  state = { ...state, items: [...state.items, item], activity: [...state.activity, log(parentId, `added the subitem "${n}"`)] };
  emit(); await wait(); return item;
}
export async function moveSubitem(itemId: string, beforeId: string | null) {
  if (!editable()) return;
  const it = state.items.find((i) => i.id === itemId);
  if (!it?.parentId || itemId === beforeId) return;
  const upd = reorder(state.items.filter((i) => i.parentId === it.parentId), itemId, beforeId);
  if (!upd.size) return;
  state = { ...state, items: state.items.map((i) => (upd.has(i.id) ? { ...i, position: upd.get(i.id)! } : i)) };
  emit(); await wait();
}
export async function createColumn(boardId: string, type: ColumnType, title: string): Promise<Column> {
  if (!editable()) throw new Error('You have view-only access.');
  const pos = Math.max(0, ...state.columns.filter((c) => c.boardId === boardId).map((c) => c.position)) + 1;
  const settings = type === 'status'
    ? { labels: [{ id: uid('l'), name: 'Not started', tone: 'slate' as Tone }, { id: uid('l'), name: 'Working on it', tone: 'amber' as Tone }, { id: uid('l'), name: 'Done', tone: 'sage' as Tone }] }
    : {};
  const col: Column = { id: uid('c'), boardId, type, title, settings, position: pos };
  state = { ...state, columns: [...state.columns, col] }; emit(); await wait(); return col;
}
// Edit a status column's labels. Same rules and same effects as the database function update_status_labels:
// removing a label clears it on every item that used it and pauses automations that depend on it.
export async function updateStatusLabels(columnId: string, labels: StatusLabel[]): Promise<{ ok: true; cleared: number; paused: number } | { ok: false; error: string }> {
  if (!editable()) return { ok: false, error: 'You have view-only access.' };
  const col = state.columns.find((c) => c.id === columnId);
  if (!col || col.type !== 'status') return { ok: false, error: 'That is not a status column.' };
  const errs = validateLabels(labels);
  const first = Object.values(errs)[0];
  if (first) return { ok: false, error: first };
  const next = labels.map((l) => ({ id: l.id.startsWith('new-') ? uid('l') : l.id, name: l.name.trim(), tone: l.tone }));
  const removed = new Set((col.settings.labels ?? []).map((l) => l.id).filter((id) => !next.some((n) => n.id === id)));
  const cells = { ...state.cells };
  let cleared = 0;
  for (const it of state.items.filter((i) => i.boardId === col.boardId)) {
    const key = `${it.id}:${columnId}`;
    if (typeof cells[key] === 'string' && removed.has(cells[key] as string)) { cells[key] = null; cleared++; }
  }
  let paused = 0;
  const automations = state.automations.map((a) => {
    if (a.boardId !== col.boardId || !a.enabled) return a;
    const uses = (a.trigger.type === 'status_changed' && a.trigger.labelId !== null && removed.has(a.trigger.labelId)) || (a.action.type === 'set_status' && removed.has(a.action.labelId));
    if (uses) { paused++; return { ...a, enabled: false }; }
    return a;
  });
  state = { ...state, cells, automations, columns: state.columns.map((c) => (c.id === columnId ? { ...c, settings: { ...c.settings, labels: next } } : c)) };
  emit(); await wait();
  return { ok: true, cleared, paused };
}
export async function renameColumn(id: string, title: string) {
  if (!editable()) return;
  state = { ...state, columns: state.columns.map((c) => (c.id === id ? { ...c, title } : c)) }; emit(); await wait();
}
export async function deleteColumn(id: string) {
  if (!editable()) return;
  const cells = { ...state.cells };
  Object.keys(cells).forEach((k) => { if (k.endsWith(`:${id}`)) delete cells[k]; });
  state = { ...state, columns: state.columns.filter((c) => c.id !== id), cells }; emit(); await wait();
}
function describe(col: Column | undefined, value: CellValue): string {
  if (!col) return 'changed a field';
  if (col.type === 'status') return `set ${col.title} to ${col.settings.labels?.find((l) => l.id === value)?.name ?? 'nothing'}`;
  if (col.type === 'people') return `changed ${col.title} to ${(Array.isArray(value) ? value : []).map((id) => state.users.find((u) => u.id === id)?.name).filter(Boolean).join(', ') || 'nobody'}`;
  if (col.type === 'numbers') return `set ${col.title} to ${value ?? 'empty'}`;
  return `updated ${col.title}`;
}
function log(itemId: string, text: string, userId = state.currentUserId) {
  return { id: uid('a'), itemId, userId, text, createdAt: new Date().toISOString() };
}
function shortName(n: string) { return n.length > 32 ? `${n.slice(0, 32)}…` : n; }
function notify(userId: string, kind: Notification['kind'], itemId: string, text: string, actorId: string | null): Notification | null {
  if (actorId && userId === actorId) return null; // never notify yourself
  const item = state.items.find((i) => i.id === itemId);
  if (!item) return null;
  return { id: uid('n'), userId, kind, itemId, boardId: item.boardId, actorId, text, createdAt: new Date().toISOString(), readAt: null };
}

// Automation engine: trigger -> action. Each firing carries a depth so a rule that sets a
// status cannot retrigger forever (limit 5, mirrors the schema's check constraint).
const MAX_DEPTH = 5;
export const AUTOMATION_QUOTA = 250;
function matches(t: Trigger, ev: { type: 'status_changed'; columnId: string; labelId: string | null } | { type: 'item_created' }) {
  if (t.type !== ev.type) return false;
  if (t.type === 'status_changed' && ev.type === 'status_changed') return t.columnId === ev.columnId && (t.labelId === null || t.labelId === ev.labelId);
  return true;
}
function fire(boardId: string, itemId: string, ev: Parameters<typeof matches>[1], depth: number) {
  if (depth >= MAX_DEPTH) return;
  const runsTotal = state.automations.reduce((n, a) => n + a.runs, 0);
  for (const a of state.automations.filter((x) => x.boardId === boardId && x.enabled && matches(x.trigger, ev))) {
    if (runsTotal >= AUTOMATION_QUOTA) return;
    state = { ...state, automations: state.automations.map((x) => (x.id === a.id ? { ...x, runs: x.runs + 1 } : x)) };
    const act = a.action;
    const item = state.items.find((i) => i.id === itemId);
    if (!item) return;
    if (act.type === 'notify') {
      const n = notify(act.userId, 'automation', itemId, `${a.name}: "${shortName(item.name)}"`, null);
      if (n) state = { ...state, notifications: [...state.notifications, n] };
    } else if (act.type === 'set_status') {
      applyCell(itemId, act.columnId, act.labelId, depth + 1, `automation "${a.name}"`);
    } else if (act.type === 'assign') {
      const cur = state.cells[`${itemId}:${act.columnId}`];
      const ids = Array.isArray(cur) ? cur : [];
      if (!ids.includes(act.userId)) applyCell(itemId, act.columnId, [...ids, act.userId], depth + 1, `automation "${a.name}"`);
    }
  }
}
function applyCell(itemId: string, columnId: string, value: CellValue, depth: number, via?: string) {
  const col = state.columns.find((c) => c.id === columnId);
  const item = state.items.find((i) => i.id === itemId);
  if (!col || !item) return;
  const prev = state.cells[`${itemId}:${columnId}`];
  const text = `${describe(col, value)}${via ? ` (via ${via})` : ''}`;
  state = { ...state, cells: { ...state.cells, [`${itemId}:${columnId}`]: value }, activity: [...state.activity, log(itemId, text, via ? 'system' : state.currentUserId)] };
  if (col.type === 'people') {
    const before = Array.isArray(prev) ? prev : [];
    const added = (Array.isArray(value) ? value : []).filter((id) => !before.includes(id));
    const notes = added.map((uid_) => notify(uid_, 'assigned', itemId, `assigned you to "${shortName(item.name)}"`, state.currentUserId)).filter(Boolean) as Notification[];
    if (notes.length) state = { ...state, notifications: [...state.notifications, ...notes] };
  }
  if (col.type === 'status' && prev !== value) fire(item.boardId, itemId, { type: 'status_changed', columnId, labelId: typeof value === 'string' ? value : null }, depth);
}
export const MAX_LONG_TEXT = 5000;
export async function setCell(itemId: string, columnId: string, value: CellValue) {
  if (!editable()) return;
  const col = state.columns.find((c) => c.id === columnId);
  if (col?.type === 'long_text' && typeof value === 'string' && value.length > MAX_LONG_TEXT) return;   // the editor stops this earlier; this is the backstop
  applyCell(itemId, columnId, value, 0); emit(); await wait();
}
export async function addUpdate(itemId: string, body: string): Promise<Update> {
  if (!editable()) throw new Error('You have view-only access.');
  const mentions = state.users.filter((u) => new RegExp(`@${u.name.split(' ')[0]}\\b`, 'i').test(body)).map((u) => u.id);
  const up: Update = { id: uid('up'), itemId, authorId: state.currentUserId, body, mentions, createdAt: new Date().toISOString() };
  const item = state.items.find((i) => i.id === itemId);
  const notes = item ? mentions.map((m) => notify(m, 'mention', itemId, `mentioned you in "${shortName(item.name)}"`, state.currentUserId)).filter(Boolean) as Notification[] : [];
  state = { ...state, updates: [...state.updates, up], notifications: [...state.notifications, ...notes] }; emit(); await wait(); return up;
}
export async function deleteUpdate(id: string) {
  if (!editable()) return;
  state = { ...state, updates: state.updates.filter((u) => u.id !== id) }; emit(); await wait();
}

// ---- saved views: a name for a combination of search, filters, sort and grouping, shared with the board ----
export const MAX_VIEW_NAME = 40;
export async function saveView(boardId: string, name: string, settings: SavedViewSettings): Promise<{ ok: true; view: SavedView } | { ok: false; error: string }> {
  if (!editable()) return { ok: false, error: 'You have view-only access.' };
  const n = name.trim();
  if (!n) return { ok: false, error: 'Give the view a name.' };
  if (n.length > MAX_VIEW_NAME) return { ok: false, error: `Use ${MAX_VIEW_NAME} characters or fewer.` };
  if (state.savedViews.some((v) => v.boardId === boardId && v.name.toLowerCase() === n.toLowerCase())) return { ok: false, error: 'This board already has a view with that name.' };
  const view: SavedView = { id: uid('sv'), boardId, name: n, settings: { ...settings, statusIds: [...settings.statusIds], personIds: [...settings.personIds] }, createdBy: state.currentUserId, createdAt: new Date().toISOString() };
  state = { ...state, savedViews: [...state.savedViews, view] }; emit(); await wait(); return { ok: true, view };
}
export async function updateView(id: string, settings: SavedViewSettings) {
  if (!editable()) return;
  state = { ...state, savedViews: state.savedViews.map((v) => (v.id === id ? { ...v, settings: { ...settings, statusIds: [...settings.statusIds], personIds: [...settings.personIds] } } : v)) }; emit(); await wait();
}
export async function deleteView(id: string) {
  if (!editable()) return;
  state = { ...state, savedViews: state.savedViews.filter((v) => v.id !== id) }; emit(); await wait();
}
// ---- automations ----
export async function createAutomation(boardId: string, name: string, trigger: Trigger, action: Action): Promise<Automation> {
  if (!editable()) throw new Error('You have view-only access.');
  const a: Automation = { id: uid('a'), boardId, name, enabled: true, trigger, action, runs: 0 };
  state = { ...state, automations: [...state.automations, a] }; emit(); await wait(); return a;
}
export async function toggleAutomation(id: string) {
  if (!editable()) return;
  state = { ...state, automations: state.automations.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)) }; emit(); await wait();
}
export async function deleteAutomation(id: string) {
  if (!editable()) return;
  state = { ...state, automations: state.automations.filter((a) => a.id !== id) }; emit(); await wait();
}
// ---- inbox ----
export async function markNotificationsRead(ids: string[]) {
  const now = new Date().toISOString();
  state = { ...state, notifications: state.notifications.map((n) => (ids.includes(n.id) && !n.readAt ? { ...n, readAt: now } : n)) }; emit(); await wait();
}
export async function switchUser(id: string) { state = { ...state, currentUserId: id }; emit(); await wait(); }
// ---- sharing ----
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export async function inviteMember(email: string, role: Role): Promise<{ ok: true } | { ok: false; error: string }> {
  const e = email.trim().toLowerCase();
  if (!EMAIL.test(e)) return { ok: false, error: 'Enter a full address, like name@company.com.' };
  if (state.members.some((m) => m.email.toLowerCase() === e)) return { ok: false, error: 'That person is already on this workspace.' };
  if (role === 'guest' && state.plan === 'free') return { ok: false, error: 'Guests need a paid plan.' };
  const m: Member = { id: uid('m'), userId: null, email: e, role, pending: true };
  state = { ...state, members: [...state.members, m] }; emit(); await wait(); return { ok: true };
}
export async function setMemberRole(id: string, role: Role) {
  state = { ...state, members: state.members.map((m) => (m.id === id ? { ...m, role } : m)) }; emit(); await wait();
}
export async function removeMember(id: string) {
  state = { ...state, members: state.members.filter((m) => m.id !== id) }; emit(); await wait();
}

// ---- profile, workspace, plan ----
export async function updateProfile(name: string) {
  const n = name.trim(); if (!n) return;
  const initials = n.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  state = { ...state, users: state.users.map((u) => (u.id === state.currentUserId ? { ...u, name: n, initials } : u)) }; emit(); await wait();
}
// ---- workspaces: a way to group boards; people and billing stay with the account ----
export const MAX_WORKSPACES = 20;
export const MAX_WORKSPACE_NAME = 80;
const isAdmin = () => state.members.find((m) => m.userId === state.currentUserId)?.role === 'admin';
type WsResult = { ok: true; workspace: Workspace } | { ok: false; error: string };
function checkWorkspaceName(name: string, exceptId?: string): string | null {
  const n = name.trim();
  if (!n) return 'Give the workspace a name.';
  if (n.length > MAX_WORKSPACE_NAME) return `Use ${MAX_WORKSPACE_NAME} characters or fewer.`;
  if (state.workspaces.some((w) => w.id !== exceptId && w.name.trim().toLowerCase() === n.toLowerCase())) return 'You already have a workspace with that name.';
  return null;
}
export async function createWorkspace(name: string): Promise<WsResult> {
  if (!isAdmin()) return { ok: false, error: 'Only admins can create workspaces.' };
  const bad = checkWorkspaceName(name); if (bad) return { ok: false, error: bad };
  if (state.workspaces.length >= MAX_WORKSPACES) return { ok: false, error: `An account can have up to ${MAX_WORKSPACES} workspaces.` };
  const workspace: Workspace = { id: uid('w'), name: name.trim() };
  state = { ...state, workspaces: [...state.workspaces, workspace], currentWorkspaceId: workspace.id }; emit(); await wait();
  return { ok: true, workspace };
}
export const workspaceIdNow = () => state.currentWorkspaceId;
export async function switchWorkspace(id: string) {
  if (!state.workspaces.some((w) => w.id === id) || state.currentWorkspaceId === id) return;
  state = { ...state, currentWorkspaceId: id }; emit(); await wait();
}
export async function renameWorkspace(id: string, name: string): Promise<{ ok: true } | { ok: false; error: string }> {
  if (!isAdmin()) return { ok: false, error: 'Only admins can rename workspaces.' };
  const bad = checkWorkspaceName(name, id); if (bad) return { ok: false, error: bad };
  state = { ...state, workspaces: state.workspaces.map((w) => (w.id === id ? { ...w, name: name.trim() } : w)) }; emit(); await wait();
  return { ok: true };
}
// Deletes the workspace and every board in it, with everything on them. Never the last workspace.
export async function deleteWorkspace(id: string): Promise<{ ok: true; boards: number; items: number } | { ok: false; error: string }> {
  if (!isAdmin()) return { ok: false, error: 'Only admins can delete workspaces.' };
  if (state.workspaces.length <= 1) return { ok: false, error: 'An account needs at least one workspace.' };
  if (!state.workspaces.some((w) => w.id === id)) return { ok: false, error: 'That workspace is already gone.' };
  const boardIds = new Set(state.boards.filter((b) => b.workspaceId === id).map((b) => b.id));
  const itemIds = new Set(state.items.filter((i) => boardIds.has(i.boardId)).map((i) => i.id));
  const cells = Object.fromEntries(Object.entries(state.cells).filter(([k]) => !itemIds.has(k.split(':')[0])));
  const remaining = state.workspaces.filter((w) => w.id !== id);
  state = { ...state,
    workspaces: remaining,
    currentWorkspaceId: state.currentWorkspaceId === id ? remaining[0].id : state.currentWorkspaceId,
    boards: state.boards.filter((b) => !boardIds.has(b.id)),
    groups: state.groups.filter((g) => !boardIds.has(g.boardId)),
    columns: state.columns.filter((c) => !boardIds.has(c.boardId)),
    items: state.items.filter((i) => !itemIds.has(i.id)),
    cells,
    updates: state.updates.filter((u) => !itemIds.has(u.itemId)),
    activity: state.activity.filter((a) => !itemIds.has(a.itemId)),
    automations: state.automations.filter((a) => !boardIds.has(a.boardId)),
    forms: state.forms.filter((f) => !boardIds.has(f.boardId)),
    savedViews: state.savedViews.filter((v) => !boardIds.has(v.boardId)),
    notifications: state.notifications.filter((n) => !boardIds.has(n.boardId)),
  };
  emit(); await wait();
  return { ok: true, boards: boardIds.size, items: itemIds.size };
}
export async function moveBoard(boardId: string, workspaceId: string) {
  if (!editable()) return;
  if (!state.workspaces.some((w) => w.id === workspaceId)) return;
  state = { ...state, boards: state.boards.map((b) => (b.id === boardId ? { ...b, workspaceId } : b)) }; emit(); await wait();
}
export async function setPlan(plan: Plan, seats: number, annual: boolean) {
  state = { ...state, plan, seats, annual }; emit(); await wait();
}
// ---- sign in (demo only: no real credentials are checked) ----
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
type AuthResult = { ok: true } | { ok: false; field: 'email' | 'password' | 'name' | 'form'; error: string };
export async function signIn(email: string, password: string): Promise<AuthResult> {
  if (!EMAIL_RE.test(email.trim())) return { ok: false, field: 'email', error: 'Enter a full address, like name@company.com.' };
  if (password.length < 8) return { ok: false, field: 'password', error: 'Passwords have at least 8 characters.' };
  const m = state.members.find((x) => x.email.toLowerCase() === email.trim().toLowerCase() && x.userId);
  if (!m) return { ok: false, field: 'form', error: 'No account uses that email. Check the spelling or create one.' };
  state = { ...state, currentUserId: m.userId! }; emit(); await wait(); return { ok: true };
}
export async function signUp(name: string, email: string, password: string): Promise<AuthResult> {
  if (!name.trim()) return { ok: false, field: 'name', error: 'Tell us what to call you.' };
  if (!EMAIL_RE.test(email.trim())) return { ok: false, field: 'email', error: 'Enter a full address, like name@company.com.' };
  if (password.length < 8) return { ok: false, field: 'password', error: 'Passwords have at least 8 characters.' };
  if (state.members.some((x) => x.email.toLowerCase() === email.trim().toLowerCase())) return { ok: false, field: 'email', error: 'That email already has an account. Try signing in.' };
  const id = uid('u');
  const initials = name.trim().split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
  const tones: Tone[] = ['sage', 'violet', 'sky', 'amber', 'rose', 'teal'];
  state = { ...state, currentUserId: id,
    users: [...state.users, { id, name: name.trim(), initials, tone: tones[state.users.length % tones.length] }],
    members: [...state.members, { id: uid('m'), userId: id, email: email.trim().toLowerCase(), role: 'member', pending: false }] };
  emit(); await wait(); return { ok: true };
}
// ---- public forms ----
const slugify = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export async function saveForm(boardId: string, patch: Partial<Omit<FormConfig, 'id' | 'boardId' | 'slug'>>): Promise<FormConfig> {
  if (!editable()) throw new Error('You have view-only access.');
  const existing = state.forms.find((f) => f.boardId === boardId);
  const board = state.boards.find((b) => b.id === boardId)!;
  if (existing) {
    const f = { ...existing, ...patch };
    state = { ...state, forms: state.forms.map((x) => (x.id === f.id ? f : x)) }; emit(); await wait(); return f;
  }
  const f: FormConfig = { id: uid('f'), boardId, slug: `${slugify(board.name)}-${uid('').slice(1, 5)}`, title: `Send a request to ${board.name}`, intro: 'Tell us what you need and we will add it to the board.',
    enabled: true, questions: [{ columnId: 'name', label: 'What do you need?', required: true }], ...patch };
  state = { ...state, forms: [...state.forms, f] }; emit(); await wait(); return f;
}
export async function submitForm(slug: string, answers: Record<string, string>, honeypot: string): Promise<{ ok: true } | { ok: false; error: string }> {
  const f = state.forms.find((x) => x.slug === slug);
  if (!f || !f.enabled) return { ok: false, error: 'This form is not accepting answers right now.' };
  if (honeypot) return { ok: true }; // bots fill hidden fields; pretend success, store nothing
  for (const q of f.questions) if (q.required && !(answers[q.columnId] ?? '').trim()) return { ok: false, error: `Please answer "${q.label}".` };
  const group = state.groups.filter((g) => g.boardId === f.boardId).sort((a, b) => a.position - b.position)[0];
  if (!group) return { ok: false, error: 'This board has no group to receive answers.' };
  const name = (answers.name ?? '').trim() || 'New request';
  const item = await insertItem(f.boardId, group.id, name);
  for (const q of f.questions) {
    if (q.columnId === 'name') continue;
    const col = state.columns.find((c) => c.id === q.columnId); const raw = (answers[q.columnId] ?? '').trim();
    if (!col || !raw) continue;
    const val: CellValue = col.type === 'numbers' ? (Number.isNaN(Number(raw)) ? null : Number(raw)) : col.type === 'status' ? raw : raw;
    applyCell(item.id, col.id, val, 0);
  }
  emit(); await wait(); return { ok: true };
}
