import 'server-only';
import { randomBytes, scryptSync, timingSafeEqual, createHash } from 'node:crypto';
import type { Db } from './db';
import { tx, bumpRev } from './db';
import type { Role, Tone, User, Member, State } from '../../types';

const DAY = 86_400_000;
export const SESSION_DAYS = 30;
export const MIN_PASSWORD = 8;
const TONES: Tone[] = ['sky', 'violet', 'amber', 'sage', 'rose', 'coral', 'teal', 'slate'];

export function hashPassword(pw: string): string {
  const salt = randomBytes(16);
  return `scrypt$${salt.toString('hex')}$${scryptSync(pw, salt, 64).toString('hex')}`;
}
export function checkPassword(pw: string, stored: string): boolean {
  const [kind, salt, hash] = stored.split('$');
  if (kind !== 'scrypt' || !salt || !hash) return false;
  const a = scryptSync(pw, Buffer.from(salt, 'hex'), 64), b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}
const tokenHash = (t: string) => createHash('sha256').update(t).digest('hex');
const initials = (name: string) => name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?';
const newId = (p: string) => `${p}-${randomBytes(5).toString('hex')}`;

export const accountCount = (db: Db): number => Number((db.prepare('SELECT COUNT(*) AS n FROM accounts').get() as { n: number }).n);
export const needsSetup = (db: Db): boolean => accountCount(db) === 0;

export type Result<T = object> = ({ ok: true } & T) | { ok: false; error: string; field?: 'name' | 'username' | 'password' };

function validate(name: string, username: string, password: string): Result | null {
  if (!name.trim()) return { ok: false, field: 'name', error: 'Enter a name.' };
  if (name.trim().length > 60) return { ok: false, field: 'name', error: 'Use 60 characters or fewer for the name.' };
  if (!/^[a-z0-9._-]{2,32}$/i.test(username)) return { ok: false, field: 'username', error: 'The sign-in name needs 2 to 32 letters, numbers, dots, dashes or underscores, with no spaces.' };
  if (password.length < MIN_PASSWORD) return { ok: false, field: 'password', error: `The password needs at least ${MIN_PASSWORD} characters.` };
  if (password.length > 200) return { ok: false, field: 'password', error: 'That password is too long.' };
  return null;
}

function insertEntity(db: Db, coll: string, row: { id: string }) {
  db.prepare('INSERT OR REPLACE INTO entities (coll, id, json) VALUES (?, ?, ?)').run(coll, row.id, JSON.stringify(row));
}

// Creates a person: their profile, their role in the workspace and their sign-in. Used for the first admin and by admins afterwards.
export function createPerson(db: Db, input: { name: string; username: string; password: string; role: Role }): Result<{ userId: string }> {
  const bad = validate(input.name, input.username, input.password);
  if (bad) return bad as Result<{ userId: string }>;
  return tx(db, () => {
    if (db.prepare('SELECT 1 FROM accounts WHERE username = ?').get(input.username)) return { ok: false as const, field: 'username' as const, error: 'That sign-in name is taken.' };
    const used = (db.prepare("SELECT json FROM entities WHERE coll='users'").all() as { json: string }[]).length;
    const user: User = { id: newId('u'), name: input.name.trim(), initials: initials(input.name), tone: TONES[used % TONES.length]! };
    const member: Member = { id: newId('m'), userId: user.id, email: input.username, role: input.role, pending: false };
    insertEntity(db, 'users', user);
    insertEntity(db, 'members', member);
    db.prepare('INSERT INTO accounts (user_id, username, hash, created_at) VALUES (?, ?, ?, ?)').run(user.id, input.username, hashPassword(input.password), new Date().toISOString());
    bumpRev(db);
    return { ok: true as const, userId: user.id };
  });
}

// First run: the very first account is the admin, and the workspace starts empty (or with the sample boards if asked).
export function firstRun(db: Db, input: { name: string; username: string; password: string; workspaceName?: string }): Result<{ userId: string }> {
  if (!needsSetup(db)) return { ok: false, error: 'This office is already set up. Sign in instead.' };
  const r = createPerson(db, { ...input, role: 'admin' });
  if (r.ok) tx(db, () => { insertEntity(db, 'workspaces', { id: newId('w'), name: (input.workspaceName ?? '').trim().slice(0, 60) || 'Office' } as never); bumpRev(db); });
  return r;
}

export function removePerson(db: Db, userId: string): Result {
  return tx(db, () => {
    const admins = (db.prepare("SELECT json FROM entities WHERE coll='members'").all() as { json: string }[]).map((r) => JSON.parse(r.json) as Member).filter((m) => m.role === 'admin' && m.userId);
    const target = admins.find((m) => m.userId === userId);
    if (target && admins.length === 1) return { ok: false as const, error: 'There has to be at least one admin. Make someone else an admin first.' };
    db.prepare("DELETE FROM entities WHERE coll='members' AND json_extract(json, '$.userId') = ?").run(userId);
    db.prepare('DELETE FROM accounts WHERE user_id = ?').run(userId);
    db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);
    bumpRev(db);
    return { ok: true as const };
  });
}

export function setPassword(db: Db, userId: string, password: string): Result {
  if (password.length < MIN_PASSWORD) return { ok: false, field: 'password', error: `The password needs at least ${MIN_PASSWORD} characters.` };
  const r = db.prepare('UPDATE accounts SET hash = ? WHERE user_id = ?').run(hashPassword(password), userId);
  if (!r.changes) return { ok: false, error: 'No such person.' };
  db.prepare('DELETE FROM sessions WHERE user_id = ?').run(userId);   // signs them out everywhere
  return { ok: true };
}

const DUMMY = hashPassword('not-a-real-password');
export function signIn(db: Db, username: string, password: string): Result<{ token: string; userId: string }> {
  const row = db.prepare('SELECT user_id, hash FROM accounts WHERE username = ?').get(username.trim()) as { user_id: string; hash: string } | undefined;
  const ok = checkPassword(password, row?.hash ?? DUMMY);          // same work whether or not the name exists
  if (!row || !ok) return { ok: false, error: 'That name and password do not match.' };
  const token = randomBytes(32).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires_at < ?').run(Date.now());
  db.prepare('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)').run(tokenHash(token), row.user_id, Date.now() + SESSION_DAYS * DAY);
  return { ok: true, token, userId: row.user_id };
}
export function signOut(db: Db, token: string) { db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash(token)); }

export interface Actor { userId: string; role: Role }
export function actorFor(db: Db, token: string | undefined): Actor | null {
  if (!token) return null;
  const s = db.prepare('SELECT user_id, expires_at FROM sessions WHERE token_hash = ?').get(tokenHash(token)) as { user_id: string; expires_at: number } | undefined;
  if (!s || s.expires_at < Date.now()) return null;
  const m = (db.prepare("SELECT json FROM entities WHERE coll='members' AND json_extract(json, '$.userId') = ?").get(s.user_id) as { json: string } | undefined);
  if (!m) return null;
  return { userId: s.user_id, role: (JSON.parse(m.json) as Member).role };
}

export type { State };
