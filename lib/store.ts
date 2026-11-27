'use client';
// Fake data layer. Function signatures are async and shaped like the server actions in
// replica/architecture.md, so swapping in Supabase (replica-backend) changes no screen code.
import { useSyncExternalStore } from 'react';
import { seed } from './seed';
import type { Action, Automation, Board, CellValue, Member, Notification, Role, Trigger, Column, ColumnType, Group, Item, State, Tone, Update } from './types';

const KEY = 'weekly-horse:v1';
let state: State = seed();
const serverState = state;
const listeners = new Set<() => void>();
let loaded = false;

function emit() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* storage unavailable */ }
  listeners.forEach((l) => l());
}
function subscribe(l: () => void) {
  listeners.add(l);
  if (!loaded && typeof window !== 'undefined') {
    loaded = true;
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) { state = { ...seed(), ...(JSON.parse(raw) as Partial<State>) } as State; queueMicrotask(() => listeners.forEach((x) => x())); }
    } catch { /* ignore corrupt storage */ }
  }
  return () => listeners.delete(l);
}
export function useStore(): State {
  return useSyncExternalStore(subscribe, () => state, () => serverState);
}
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 9)}`;
const wait = () => Promise.resolve();

export async function resetDemo() { state = seed(); emit(); await wait(); }

export async function createBoard(name: string, tone: Tone = 'teal'): Promise<Board> {
  const id = uid('b');
  const board: Board = { id, workspaceId: 'w1', name, description: '', tone };
  const groupId = uid('g');
  const statusCol: Column = { id: uid('c'), boardId: id, type: 'status', title: 'Status', position: 1,
    settings: { labels: [
      { id: uid('l'), name: 'Not started', tone: 'slate' }, { id: uid('l'), name: 'Working on it', tone: 'amber' },
      { id: uid('l'), name: 'Done', tone: 'sage' }] } };
  state = { ...state, boards: [...state.boards, board],
    groups: [...state.groups, { id: groupId, boardId: id, title: 'First group', tone: 'sky', position: 1, collapsed: false }],
    columns: [...state.columns, statusCol,
      { id: uid('c'), boardId: id, type: 'people', title: 'Owner', settings: {}, position: 2 },
      { id: uid('c'), boardId: id, type: 'date', title: 'Due', settings: {}, position: 3 }] };
  emit(); await wait(); return board;
}
export async function renameBoard(id: string, name: string) {
  state = { ...state, boards: state.boards.map((b) => (b.id === id ? { ...b, name } : b)) }; emit(); await wait();
}
export async function createGroup(boardId: string, title: string): Promise<Group> {
  const pos = Math.max(0, ...state.groups.filter((g) => g.boardId === boardId).map((g) => g.position)) + 1;
  const tones: Tone[] = ['sage', 'sky', 'violet', 'amber', 'rose', 'teal', 'coral'];
  const g: Group = { id: uid('g'), boardId, title, tone: tones[pos % tones.length], position: pos, collapsed: false };
  state = { ...state, groups: [...state.groups, g] }; emit(); await wait(); return g;
}
export async function updateGroup(id: string, patch: Partial<Pick<Group, 'title' | 'collapsed'>>) {
  state = { ...state, groups: state.groups.map((g) => (g.id === id ? { ...g, ...patch } : g)) }; emit(); await wait();
}
export async function createItem(boardId: string, groupId: string, name: string): Promise<Item> {
  const pos = Math.max(0, ...state.items.filter((i) => i.groupId === groupId).map((i) => i.position)) + 1;
  const item: Item = { id: uid('i'), boardId, groupId, name, position: pos, createdAt: new Date().toISOString() };
  state = { ...state, items: [...state.items, item] };
  fire(boardId, item.id, { type: 'item_created' }, 0);
  emit(); await wait(); return item;
}
export async function renameItem(id: string, name: string) {
  state = { ...state, items: state.items.map((i) => (i.id === id ? { ...i, name } : i)), activity: [...state.activity, log(id, `renamed the item to "${name}"`)] }; emit(); await wait();
}
export async function archiveItem(id: string) {
  state = { ...state, items: state.items.filter((i) => i.id !== id) }; emit(); await wait();
}
export async function createColumn(boardId: string, type: ColumnType, title: string): Promise<Column> {
  const pos = Math.max(0, ...state.columns.filter((c) => c.boardId === boardId).map((c) => c.position)) + 1;
  const settings = type === 'status'
    ? { labels: [{ id: uid('l'), name: 'Not started', tone: 'slate' as Tone }, { id: uid('l'), name: 'Working on it', tone: 'amber' as Tone }, { id: uid('l'), name: 'Done', tone: 'sage' as Tone }] }
    : {};
  const col: Column = { id: uid('c'), boardId, type, title, settings, position: pos };
  state = { ...state, columns: [...state.columns, col] }; emit(); await wait(); return col;
}
export async function renameColumn(id: string, title: string) {
  state = { ...state, columns: state.columns.map((c) => (c.id === id ? { ...c, title } : c)) }; emit(); await wait();
}
export async function deleteColumn(id: string) {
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
export async function setCell(itemId: string, columnId: string, value: CellValue) {
  applyCell(itemId, columnId, value, 0); emit(); await wait();
}
export async function addUpdate(itemId: string, body: string): Promise<Update> {
  const mentions = state.users.filter((u) => new RegExp(`@${u.name.split(' ')[0]}\\b`, 'i').test(body)).map((u) => u.id);
  const up: Update = { id: uid('up'), itemId, authorId: state.currentUserId, body, mentions, createdAt: new Date().toISOString() };
  const item = state.items.find((i) => i.id === itemId);
  const notes = item ? mentions.map((m) => notify(m, 'mention', itemId, `mentioned you in "${shortName(item.name)}"`, state.currentUserId)).filter(Boolean) as Notification[] : [];
  state = { ...state, updates: [...state.updates, up], notifications: [...state.notifications, ...notes] }; emit(); await wait(); return up;
}
export async function deleteUpdate(id: string) {
  state = { ...state, updates: state.updates.filter((u) => u.id !== id) }; emit(); await wait();
}

// ---- automations ----
export async function createAutomation(boardId: string, name: string, trigger: Trigger, action: Action): Promise<Automation> {
  const a: Automation = { id: uid('a'), boardId, name, enabled: true, trigger, action, runs: 0 };
  state = { ...state, automations: [...state.automations, a] }; emit(); await wait(); return a;
}
export async function toggleAutomation(id: string) {
  state = { ...state, automations: state.automations.map((a) => (a.id === id ? { ...a, enabled: !a.enabled } : a)) }; emit(); await wait();
}
export async function deleteAutomation(id: string) {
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
