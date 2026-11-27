'use client';
// Fake data layer. Function signatures are async and shaped like the server actions in
// replica/architecture.md, so swapping in Supabase (replica-backend) changes no screen code.
import { useSyncExternalStore } from 'react';
import { seed } from './seed';
import type { Board, CellValue, Column, ColumnType, Group, Item, State, Tone, Update } from './types';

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
  state = { ...state, items: [...state.items, item] }; emit(); await wait(); return item;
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
function log(itemId: string, text: string) {
  return { id: uid('a'), itemId, userId: state.currentUserId, text, createdAt: new Date().toISOString() };
}
export async function setCell(itemId: string, columnId: string, value: CellValue) {
  const col = state.columns.find((c) => c.id === columnId);
  state = { ...state, cells: { ...state.cells, [`${itemId}:${columnId}`]: value }, activity: [...state.activity, log(itemId, describe(col, value))] };
  emit(); await wait();
}
export async function addUpdate(itemId: string, body: string): Promise<Update> {
  const mentions = state.users.filter((u) => new RegExp(`@${u.name.split(' ')[0]}\\b`, 'i').test(body)).map((u) => u.id);
  const up: Update = { id: uid('up'), itemId, authorId: state.currentUserId, body, mentions, createdAt: new Date().toISOString() };
  state = { ...state, updates: [...state.updates, up] }; emit(); await wait(); return up;
}
export async function deleteUpdate(id: string) {
  state = { ...state, updates: state.updates.filter((u) => u.id !== id) }; emit(); await wait();
}
