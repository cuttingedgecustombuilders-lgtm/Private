import { cookies } from 'next/headers';
import { officeDb, getRev } from '@/lib/server/office/db';
import { firstRun, needsSetup, signIn, signOut, createPerson, removePerson, setPassword, SESSION_DAYS } from '@/lib/server/office/auth';
import { applyChanges, loadState, MAX_PATCH_BYTES } from '@/lib/server/office/sync';
import { COOKIE, currentActor, isOffice, json, sameOrigin, sessionToken } from '@/lib/server/office/http';
import { rateLimit, clientIp } from '@/lib/server/rate-limit';
import type { Patch } from '@/lib/sync';
import type { Role } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';
type Ctx = { params: Promise<{ action: string }> };
const ROLES: Role[] = ['admin', 'member', 'viewer', 'guest'];
const str = (v: unknown, max = 200) => (typeof v === 'string' && v.length <= max ? v : '');

async function startSession(token: string) {
  (await cookies()).set(COOKIE, token, { httpOnly: true, sameSite: 'lax', path: '/', maxAge: SESSION_DAYS * 86400, secure: process.env.WH_SECURE_COOKIES === '1' });
}

export async function GET(req: Request, { params }: Ctx) {
  if (!isOffice()) return json({ error: 'Not found' }, 404);
  const { action } = await params;
  const db = officeDb();
  if (action === 'me') {
    const actor = await currentActor();
    return json({ needsSetup: needsSetup(db), signedIn: !!actor, userId: actor?.userId ?? null, role: actor?.role ?? null });
  }
  if (action === 'state') {
    const actor = await currentActor();
    if (!actor) return json({ error: 'Sign in first.' }, 401);
    const rev = getRev(db);
    const since = Number(new URL(req.url).searchParams.get('since'));
    if (Number.isFinite(since) && since === rev) return json({ rev, unchanged: true });
    return json({ rev, state: loadState(db, actor) });
  }
  return json({ error: 'Not found' }, 404);
}

export async function POST(req: Request, { params }: Ctx) {
  if (!isOffice()) return json({ error: 'Not found' }, 404);
  if (!sameOrigin(req)) return json({ error: 'Wrong origin.' }, 403);
  const { action } = await params;
  const db = officeDb();
  const text = await req.text();
  if (text.length > MAX_PATCH_BYTES + 10_000) return json({ error: 'That is too large.' }, 413);
  let body: Record<string, unknown> = {};
  try { body = text ? JSON.parse(text) : {}; } catch { return json({ error: 'Bad request.' }, 400); }

  if (action === 'login') {
    const ip = clientIp(req.headers), name = str(body.username, 64).toLowerCase();
    const a = rateLimit(`login:ip:${ip}`, 30, 60_000), b = rateLimit(`login:user:${name}`, 8, 60_000);
    if (!a.ok || !b.ok) return json({ ok: false, error: 'Too many tries. Wait a minute and try again.' }, 429);
    const r = signIn(db, name, str(body.password));
    if (!r.ok) return json(r, 401);
    await startSession(r.token);
    return json({ ok: true });
  }
  if (action === 'setup') {
    if (rateLimit(`setup:${clientIp(req.headers)}`, 10, 60_000).ok === false) return json({ ok: false, error: 'Too many tries.' }, 429);
    const r = firstRun(db, { name: str(body.name, 100), username: str(body.username, 64), password: str(body.password), workspaceName: str(body.workspaceName, 100) });
    if (!r.ok) return json(r, 400);
    const s = signIn(db, str(body.username, 64), str(body.password));
    if (s.ok) await startSession(s.token);
    return json({ ok: true });
  }
  if (action === 'logout') {
    const t = await sessionToken();
    if (t) signOut(db, t);
    (await cookies()).delete(COOKIE);
    return json({ ok: true });
  }

  const actor = await currentActor();
  if (!actor) return json({ error: 'Sign in first.' }, 401);

  if (action === 'changes') {
    const r = applyChanges(db, actor, (body.patch ?? {}) as Patch);
    return r.ok ? json({ ok: true, rev: r.rev }) : json({ ok: false, error: r.error }, r.status);
  }
  if (action === 'password') {                         // your own password
    const row = db.prepare('SELECT username FROM accounts WHERE user_id = ?').get(actor.userId) as { username: string } | undefined;
    if (!row || !signIn(db, row.username, str(body.current)).ok) return json({ ok: false, field: 'password', error: 'Your current password is not right.' }, 400);
    const r = setPassword(db, actor.userId, str(body.next));
    if (!r.ok) return json(r, 400);
    const s = signIn(db, row.username, str(body.next)); if (s.ok) await startSession(s.token);
    return json({ ok: true });
  }
  if (action === 'people') {                           // admins only
    if (actor.role !== 'admin') return json({ ok: false, error: 'Only admins can manage people.' }, 403);
    const op = str(body.op, 20);
    if (op === 'add') {
      const role = ROLES.includes(body.role as Role) ? (body.role as Role) : 'member';
      const r = createPerson(db, { name: str(body.name, 100), username: str(body.username, 64), password: str(body.password), role });
      return json(r, r.ok ? 200 : 400);
    }
    if (op === 'reset') { const r = setPassword(db, str(body.userId), str(body.password)); return json(r, r.ok ? 200 : 400); }
    if (op === 'remove') {
      if (str(body.userId) === actor.userId) return json({ ok: false, error: 'You cannot remove yourself. Ask another admin.' }, 400);
      const r = removePerson(db, str(body.userId)); return json(r, r.ok ? 200 : 400);
    }
  }
  return json({ error: 'Not found' }, 404);
}
