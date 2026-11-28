// Office server tests: logins, roles and shared data. Run: npm run test:office (no network, no accounts needed)
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDb, getRev } from '../lib/server/office/db';
import { firstRun, createPerson, signIn, actorFor, signOut, removePerson, setPassword, needsSetup, checkPassword, hashPassword } from '../lib/server/office/auth';
import { applyChanges, loadState } from '../lib/server/office/sync';
import { diffState, applyPatch } from '../lib/sync';
import { seed } from '../lib/seed';

function office() {
  const db = openDb(':memory:');
  assert.ok(needsSetup(db));
  const a = firstRun(db, { name: 'Dana Admin', username: 'dana', password: 'correct horse', workspaceName: 'Studio' });
  assert.ok(a.ok);
  const mk = (name: string, username: string, role: 'member' | 'viewer') => { const r = createPerson(db, { name, username, password: 'password1', role }); assert.ok(r.ok); return r.ok ? r.userId : ''; };
  const member = mk('Mo Member', 'mo', 'member'), viewer = mk('Vi Viewer', 'vi', 'viewer');
  const actor = (u: string, p: string) => { const s = signIn(db, u, p); assert.ok(s.ok); return actorFor(db, s.ok ? s.token : '')!; };
  return { db, admin: actor('dana', 'correct horse'), member: actor('mo', 'password1'), viewer: actor('vi', 'password1'), memberId: member, viewerId: viewer };
}
const board = { id: 'b-1', workspaceId: 'w', name: 'Plan', description: '', tone: 'teal' };

test('first run creates the admin once, with an empty workspace', () => {
  const { db, admin } = office();
  assert.equal(admin.role, 'admin');
  assert.equal(needsSetup(db), false);
  assert.equal(firstRun(db, { name: 'Eve', username: 'eve', password: 'password1' }).ok, false);
  const s = loadState(db, admin);
  assert.equal(s.boards.length, 0);
  assert.equal(s.workspaces[0]?.name, 'Studio');
  assert.equal(s.users.length, 3);
});

test('passwords are hashed, wrong ones and unknown names fail the same way', () => {
  const { db } = office();
  const stored = (db.prepare("SELECT hash FROM accounts WHERE username='dana'").get() as { hash: string }).hash;
  assert.ok(stored.startsWith('scrypt$') && !stored.includes('correct horse'));
  assert.ok(checkPassword('x1234567', hashPassword('x1234567')));
  const a = signIn(db, 'dana', 'wrong password'), b = signIn(db, 'nobody', 'wrong password');
  assert.deepEqual(a, b);
  assert.equal(signIn(db, 'DANA', 'correct horse').ok, true, 'names ignore case');
});

test('sign-in names are validated and unique', () => {
  const { db } = office();
  assert.equal(createPerson(db, { name: 'X', username: 'mo', password: 'password1', role: 'member' }).ok, false);
  assert.equal(createPerson(db, { name: 'X', username: 'has space', password: 'password1', role: 'member' }).ok, false);
  assert.equal(createPerson(db, { name: 'X', username: 'xx', password: 'short', role: 'member' }).ok, false);
});

test('members can change shared data; the change is visible to everyone and bumps the revision', () => {
  const { db, member, viewer } = office();
  const before = getRev(db);
  const r = applyChanges(db, member, { upsert: { boards: [board] }, cells: { set: { 'i1:c1': 'hello', 'i1:c2': ['u1'] } } });
  assert.ok(r.ok && r.rev === before + 1);
  const s = loadState(db, viewer);
  assert.equal(s.boards[0]?.name, 'Plan');
  assert.equal(s.cells['i1:c1'], 'hello');
  assert.equal(s.currentUserId, viewer.userId);
  const d = applyChanges(db, member, { remove: { boards: ['b-1'] }, cells: { remove: ['i1:c1'] } });
  assert.ok(d.ok);
  assert.equal(loadState(db, viewer).boards.length, 0);
});

test('viewers cannot change anything, and nothing is half-applied', () => {
  const { db, viewer } = office();
  const rev = getRev(db);
  for (const p of [{ upsert: { boards: [board] } }, { cells: { set: { 'i1:c1': 'x' } } }, { remove: { boards: ['b'] } }]) {
    const r = applyChanges(db, viewer, p);
    assert.ok(!r.ok && r.status === 403);
  }
  assert.equal(getRev(db), rev);
  assert.equal(loadState(db, viewer).boards.length, 0);
});

test('a mixed patch is all or nothing', () => {
  const { db, member } = office();
  const r = applyChanges(db, member, { upsert: { boards: [board], members: [{ id: 'm-x', userId: 'u', email: 'x', role: 'admin', pending: false }] } });
  assert.ok(!r.ok && r.status === 403, 'members cannot make admins');
  assert.equal(loadState(db, member).boards.length, 0, 'the board was rolled back too');
});

test('only admins change access; people edit only their own profile', () => {
  const { db, admin, member } = office();
  const m = loadState(db, admin).members.find((x) => x.role === 'viewer')!;
  assert.ok(!applyChanges(db, member, { upsert: { members: [{ ...m, role: 'admin' }] } }).ok);
  assert.ok(applyChanges(db, admin, { upsert: { members: [{ ...m, role: 'member' }] } }).ok);
  const me = loadState(db, member).users.find((u) => u.id === member.userId)!;
  assert.ok(applyChanges(db, member, { upsert: { users: [{ ...me, name: 'Maureen' }] } }).ok);
  const other = loadState(db, member).users.find((u) => u.id === admin.userId)!;
  assert.ok(!applyChanges(db, member, { upsert: { users: [{ ...other, name: 'Hacked' }] } }).ok);
});

test('updates and activity cannot be posted in someone else\'s name', () => {
  const { db, member, admin } = office();
  const up = { id: 'up1', itemId: 'i', authorId: admin.userId, body: 'hi', mentions: [], createdAt: new Date().toISOString() };
  assert.ok(!applyChanges(db, member, { upsert: { updates: [up] } }).ok);
  assert.ok(applyChanges(db, member, { upsert: { updates: [{ ...up, authorId: member.userId }] } }).ok);
  assert.ok(!applyChanges(db, member, { upsert: { activity: [{ id: 'a1', itemId: 'i', userId: admin.userId, text: 't', createdAt: '' }] } }).ok);
  assert.ok(applyChanges(db, member, { upsert: { activity: [{ id: 'a2', itemId: 'i', userId: 'system', text: 't', createdAt: '' }] } }).ok);
});

test('viewers can mark their own notifications read but not someone else\'s', () => {
  const { db, member, viewer } = office();
  const n = (id: string, userId: string) => ({ id, userId, kind: 'mention', itemId: 'i', boardId: 'b', actorId: null, text: 't', createdAt: '', readAt: null });
  assert.ok(applyChanges(db, member, { upsert: { notifications: [n('n1', viewer.userId), n('n2', member.userId)] } }).ok);
  assert.ok(applyChanges(db, viewer, { upsert: { notifications: [{ ...n('n1', viewer.userId), readAt: 'now' }] } }).ok);
  assert.ok(!applyChanges(db, viewer, { upsert: { notifications: [{ ...n('n2', member.userId), readAt: 'now' }] } }).ok);
  assert.ok(!applyChanges(db, viewer, { upsert: { notifications: [n('n3', viewer.userId)] } }).ok, 'viewers cannot create');
});

test('bad input is refused: unknown collections, odd cell keys, huge values', () => {
  const { db, member } = office();
  assert.ok(!applyChanges(db, member, { upsert: { sessions: [{ id: 'x' }] } as never }).ok);
  assert.ok(!applyChanges(db, member, { cells: { set: { "x'; drop table": 'v' } } }).ok);
  assert.ok(!applyChanges(db, member, { cells: { set: { 'a:b': 'x'.repeat(25_000) } } }).ok);
  assert.ok(!applyChanges(db, member, { upsert: { boards: [{ id: '' } as never] } }).ok);
});

test('signing out, removing a person and resetting a password all end sessions', () => {
  const { db, admin, member } = office();
  const s = signIn(db, 'mo', 'password1'); assert.ok(s.ok);
  const token = s.ok ? s.token : '';
  assert.ok(actorFor(db, token));
  signOut(db, token);
  assert.equal(actorFor(db, token), null);
  const s2 = signIn(db, 'mo', 'password1'); assert.ok(s2.ok);
  assert.ok(setPassword(db, member.userId, 'brand-new-pw').ok);
  assert.equal(actorFor(db, s2.ok ? s2.token : ''), null);
  assert.equal(signIn(db, 'mo', 'password1').ok, false);
  assert.ok(signIn(db, 'mo', 'brand-new-pw').ok);
  assert.ok(removePerson(db, member.userId).ok);
  assert.equal(signIn(db, 'mo', 'brand-new-pw').ok, false);
  assert.equal(removePerson(db, admin.userId).ok, false, 'the last admin cannot be removed');
});

test('expired sessions stop working', () => {
  const { db } = office();
  const s = signIn(db, 'mo', 'password1'); assert.ok(s.ok);
  db.exec('UPDATE sessions SET expires_at = 1');
  assert.equal(actorFor(db, s.ok ? s.token : ''), null);
});

test('diffState sends only what changed, and applying it gives the new state', () => {
  const a = seed();
  const item = a.items[0]!;
  const b = { ...a, items: a.items.map((i) => (i === item ? { ...i, name: 'Renamed' } : i)).filter((i) => i.id !== a.items[1]!.id), cells: { ...a.cells, 'z:z': 'new' } };
  const p = diffState(a, b)!;
  assert.deepEqual(p.upsert?.items?.map((i) => i.id), [item.id]);
  assert.deepEqual(p.remove?.items, [a.items[1]!.id]);
  assert.deepEqual(p.cells?.set, { 'z:z': 'new' });
  const c = applyPatch(a, p);
  assert.deepEqual(c.items, b.items);
  assert.equal(diffState(a, a), null);
});
