// Access-rule tests. Run:  node --test supabase/tests/rls.test.mjs
// Needs a Postgres reachable through TEST_DATABASE_URL (default: local socket, port 5433, user postgres).
// Creates a throwaway database, applies the Supabase stub and the real migration, and tries to break the rules.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

const here = dirname(fileURLToPath(import.meta.url));
const base = process.env.TEST_DATABASE_URL ?? 'postgresql://postgres@localhost:5433/postgres?host=/tmp';
const dbName = `wh_test_${process.pid}`;
const adminUrl = new URL(base);
let pool;                                     // superuser pool on the test db
const ids = {};

const u = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const U = { A: u(1), B: u(2), C: u(3), G: u(4), D: u(5), F: u(6), X: u(7) };

// run one statement as a signed-in user (RLS applies) in its own transaction
async function as(user, sql, params = []) {
  const c = await pool.connect();
  try {
    await c.query('begin');
    await c.query('set local role authenticated');
    await c.query(`select set_config('request.jwt.claim.sub', $1, true)`, [user]);
    const r = await c.query(sql, params);
    await c.query('commit');
    return r;
  } catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
async function asAnon(sql, params = []) {
  const c = await pool.connect();
  try { await c.query('begin'); await c.query('set local role anon'); const r = await c.query(sql, params); await c.query('commit'); return r; }
  catch (e) { await c.query('rollback').catch(() => {}); throw e; } finally { c.release(); }
}
const svc = (sql, params = []) => pool.query(sql, params);
const rows = async (user, sql, params) => (await as(user, sql, params)).rows;
// the statement must fail (policy, grant or business rule)
async function denied(user, sql, params, pattern) {
  await assert.rejects(() => as(user, sql, params), (e) => (pattern ?? /row-level security|permission denied/).test(e.message), `expected failure for: ${sql}`);
}
// the statement must succeed but touch nothing (RLS filters the target rows out)
async function touchesNothing(user, sql, params) { assert.equal((await as(user, sql, params)).rowCount, 0, `expected 0 rows for: ${sql}`); }

before(async () => {
  const admin = new pg.Client({ connectionString: base }); await admin.connect();
  await admin.query(`create database ${dbName}`); await admin.end();
  adminUrl.pathname = `/${dbName}`;
  pool = new pg.Pool({ connectionString: adminUrl.toString(), max: 4 });
  await pool.query(readFileSync(join(here, '00_supabase_stub.sql'), 'utf8'));
  const mdir = join(here, '..', 'migrations');
  for (const f of readdirSync(mdir).sort()) await pool.query(readFileSync(join(mdir, f), 'utf8'));

  for (const [k, id] of Object.entries(U)) await svc(`insert into auth.users (id, email, raw_user_meta_data) values ($1, $2, $3)`, [id, `${k.toLowerCase()}@test.example`, { name: `User ${k}` }]);
  const acc = async (name, plan) => (await svc(`insert into accounts (name, plan) values ($1, $2) returning id`, [name, plan])).rows[0].id;
  ids.a1 = await acc('Acme', 'basic'); ids.a2 = await acc('Other Co', 'basic'); ids.a3 = await acc('Tiny', 'free');
  const mem = (a, user, role) => svc(`insert into memberships (account_id, user_id, role) values ($1, $2, $3)`, [a, user, role]);
  await mem(ids.a1, U.A, 'admin'); await mem(ids.a1, U.B, 'member'); await mem(ids.a1, U.C, 'viewer'); await mem(ids.a1, U.G, 'guest');
  await mem(ids.a2, U.D, 'admin'); await mem(ids.a3, U.F, 'admin');
  const ws = async (a) => (await svc(`insert into workspaces (account_id, name) values ($1, 'Studio') returning id`, [a])).rows[0].id;
  ids.w1 = await ws(ids.a1); ids.w2 = await ws(ids.a2); ids.w3 = await ws(ids.a3);
  const board = async (a, w, name, vis = 'main') => (await svc(`insert into boards (account_id, workspace_id, name, visibility) values ($1, $2, $3, $4) returning id`, [a, w, name, vis])).rows[0].id;
  ids.b1 = await board(ids.a1, ids.w1, 'Main board'); ids.bp = await board(ids.a1, ids.w1, 'Private board', 'private'); ids.b2 = await board(ids.a2, ids.w2, 'Their board');
  await svc(`insert into board_members (board_id, user_id, role) values ($1, $2, 'viewer')`, [ids.b1, U.G]);
  const grp = async (b) => (await svc(`insert into groups (board_id, title) values ($1, 'G') returning id`, [b])).rows[0].id;
  ids.g1 = await grp(ids.b1); ids.gp = await grp(ids.bp); ids.g2 = await grp(ids.b2);
  const col = async (b, type, title) => (await svc(`insert into columns (board_id, type, title) values ($1, $2, $3) returning id`, [b, type, title])).rows[0].id;
  ids.c1s = await col(ids.b1, 'status', 'Status'); ids.c1p = await col(ids.b1, 'people', 'Owner'); ids.c1n = await col(ids.b1, 'numbers', 'Budget'); ids.c1t = await col(ids.b1, 'timeline', 'Timeline');
  ids.c2s = await col(ids.b2, 'status', 'Status');
  const item = async (b, g, name) => (await svc(`insert into items (board_id, group_id, name) values ($1, $2, $3) returning id`, [b, g, name])).rows[0].id;
  ids.i1 = await item(ids.b1, ids.g1, 'Visible item'); ids.ip = await item(ids.bp, ids.gp, 'Private item'); ids.i2 = await item(ids.b2, ids.g2, 'Other tenant item');
  await svc(`insert into cell_values (item_id, column_id, value) values ($1, $2, '"done"')`, [ids.i2, ids.c2s]);
  await svc(`insert into updates (item_id, author_id, body) values ($1, $2, 'secret note')`, [ids.i2, U.D]);
  await svc(`insert into notifications (user_id, kind, item_id, board_id, text) values ($1, 'mention', $2, $3, 'for A only')`, [U.A, ids.i1, ids.b1]);
  await svc(`insert into forms (board_id, public_slug, questions) values ($1, 'main-board-form', $2)`, [ids.b1, JSON.stringify([{ columnId: 'name', label: 'What do you need?', required: true }, { columnId: ids.c1n, label: 'Budget', required: false }])]);
});
after(async () => {
  await pool.end();
  const admin = new pg.Client({ connectionString: base }); await admin.connect();
  await admin.query(`drop database if exists ${dbName} with (force)`); await admin.end();
});

// ------------------------------------------------------------------ tenant isolation
test('a second company sees none of the first company\'s data, in any table', async () => {
  for (const t of ['accounts', 'workspaces', 'boards', 'groups', 'columns', 'items', 'cell_values', 'updates', 'activity_log', 'automations', 'forms', 'memberships', 'notifications', 'invites', 'board_members']) {
    const mine = await rows(U.D, `select * from ${t}`);
    const leaked = mine.filter((r) => [ids.a1, ids.b1, ids.bp, ids.i1, ids.ip, ids.w1].some((id) => Object.values(r).includes(id)));
    assert.equal(leaked.length, 0, `${t} leaked rows of another company to user D`);
  }
  assert.deepEqual((await rows(U.D, `select name from boards`)).map((r) => r.name), ['Their board']);
  assert.deepEqual((await rows(U.A, `select name from boards order by name`)).map((r) => r.name), ['Main board', 'Private board']);
});
test('another company cannot write into this company\'s boards (insert, update, delete)', async () => {
  await denied(U.D, `insert into items (board_id, group_id, name) values ($1, $2, 'x')`, [ids.b1, ids.g1]);
  await touchesNothing(U.D, `update items set name = 'hacked' where id = $1`, [ids.i1]);
  await touchesNothing(U.D, `delete from items where id = $1`, [ids.i1]);
  await denied(U.D, `insert into cell_values (item_id, column_id, value) values ($1, $2, '"x"')`, [ids.i1, ids.c1s]);
  assert.equal((await svc(`select name from items where id = $1`, [ids.i1])).rows[0].name, 'Visible item');
});
test('a client cannot attach a row to someone else\'s board by lying about board_id', async () => {
  // D owns board b2 but points the cell at A's item; the trigger takes board_id from the item, so the policy rejects it
  await denied(U.D, `insert into cell_values (item_id, column_id, board_id, value) values ($1, $2, $3, '"x"')`, [ids.i1, ids.c2s, ids.b2]);
  await denied(U.D, `insert into updates (item_id, board_id, author_id, body) values ($1, $2, $3, 'sneak')`, [ids.i1, ids.b2, U.D]);
});
test('a user cannot read another user\'s notifications or mark them read', async () => {
  assert.equal((await rows(U.B, `select * from notifications`)).length, 0);
  assert.equal((await rows(U.A, `select * from notifications`)).length, 1);
  await touchesNothing(U.B, `update notifications set read_at = now()`);
  await denied(U.A, `insert into notifications (user_id, kind, text) values ($1, 'mention', 'forged')`, [U.A], /permission denied/);
});

// ------------------------------------------------------------------ roles
test('members can write; viewers can read but nothing else', async () => {
  const added = await rows(U.B, `insert into items (board_id, group_id, name) values ($1, $2, 'From member') returning id, created_by`, [ids.b1, ids.g1]);
  assert.equal(added[0].created_by, U.B, 'created_by is stamped from the session, not the client');
  assert.ok((await rows(U.C, `select * from items where id = $1`, [ids.i1])).length === 1);
  await denied(U.C, `insert into items (board_id, group_id, name) values ($1, $2, 'viewer write')`, [ids.b1, ids.g1]);
  await touchesNothing(U.C, `update items set name = 'x' where id = $1`, [ids.i1]);
  await touchesNothing(U.C, `delete from items where id = $1`, [ids.i1]);
  await denied(U.C, `insert into updates (item_id, body) values ($1, 'hi')`, [ids.i1]);
  await denied(U.C, `insert into cell_values (item_id, column_id, value) values ($1, $2, '"x"')`, [ids.i1, ids.c1s]);
  await denied(U.C, `insert into columns (board_id, type, title) values ($1, 'text', 'Nope')`, [ids.b1]);
});
test('private boards are hidden from members and viewers, visible to admins', async () => {
  assert.equal((await rows(U.B, `select * from boards where id = $1`, [ids.bp])).length, 0);
  assert.equal((await rows(U.C, `select * from items where id = $1`, [ids.ip])).length, 0);
  assert.equal((await rows(U.A, `select * from boards where id = $1`, [ids.bp])).length, 1);
});
test('guests see only the boards they were added to, and cannot write', async () => {
  assert.deepEqual((await rows(U.G, `select name from boards`)).map((r) => r.name), ['Main board']);
  assert.equal((await rows(U.G, `select * from items where board_id = $1`, [ids.b1])).length > 0, true);
  assert.equal((await rows(U.G, `select * from items where board_id = $1`, [ids.bp])).length, 0);
  await denied(U.G, `insert into items (board_id, group_id, name) values ($1, $2, 'guest write')`, [ids.b1, ids.g1]);
  assert.equal((await rows(U.G, `select * from accounts`)).length, 0, 'guests do not see the account or its billing');
});
test('nobody on the client can change plan, billing fields or Stripe events', async () => {
  await denied(U.A, `update accounts set plan = 'pro' where id = $1`, [ids.a1], /permission denied/);
  await denied(U.A, `update accounts set stripe_customer_id = 'cus_x' where id = $1`, [ids.a1], /permission denied/);
  await denied(U.A, `select * from stripe_events`, [], /permission denied/);
  await as(U.A, `update accounts set name = 'Acme Inc' where id = $1`, [ids.a1]);
  await touchesNothing(U.B, `update accounts set name = 'Hijack' where id = $1`, [ids.a1]);
});
test('only admins change roles; members cannot promote themselves', async () => {
  await touchesNothing(U.B, `update memberships set role = 'admin' where user_id = $1`, [U.B]);
  await denied(U.B, `update memberships set user_id = $1 where user_id = $2`, [U.A, U.B], /permission denied/);
});

// ------------------------------------------------------------------ business rules in the database
test('Free plan allows 3 boards and no more; paid plans are not limited', async () => {
  const mk = (n) => as(U.F, `insert into boards (account_id, workspace_id, name) values ($1, $2, $3)`, [ids.a3, ids.w3, n]);
  await mk('one'); await mk('two'); await mk('three');
  await assert.rejects(() => mk('four'), /board_limit/);
  await svc(`update accounts set plan = 'basic' where id = $1`, [ids.a3]);
  await mk('four');
  await svc(`update accounts set plan = 'free' where id = $1`, [ids.a3]);
});
test('guests cannot be invited or added on the Free plan', async () => {
  await assert.rejects(() => svc(`insert into memberships (account_id, user_id, role) values ($1, $2, 'guest')`, [ids.a3, U.X]), /guest_plan/);
  await assert.rejects(() => as(U.F, `select public.invite_member($1, 'g@x.example', 'guest', 'h1')`, [ids.a3]), /guest_plan/);
});
test('an account always keeps one admin', async () => {
  await assert.rejects(() => svc(`update memberships set role = 'member' where account_id = $1 and user_id = $2`, [ids.a3, U.F]), /last_admin/);
  await assert.rejects(() => as(U.F, `delete from memberships where account_id = $1 and user_id = $2`, [ids.a3, U.F]), /last_admin/);
});
test('timeline end before start is rejected; typed columns are filled from the JSON value', async () => {
  await assert.rejects(() => as(U.B, `insert into cell_values (item_id, column_id, value) values ($1, $2, '["2026-12-10","2026-12-01"]')`, [ids.i1, ids.c1t]), /timeline end is before start/);
  await as(U.B, `insert into cell_values (item_id, column_id, value) values ($1, $2, '1500')`, [ids.i1, ids.c1n]);
  const r = (await svc(`select num_value from cell_values where item_id = $1 and column_id = $2`, [ids.i1, ids.c1n])).rows[0];
  assert.equal(Number(r.num_value), 1500);
});
test('mentions notify the person once and never the author; assignments notify the new owner', async () => {
  await as(U.B, `insert into updates (item_id, body, mentions) values ($1, 'ping', $2)`, [ids.i1, [U.A, U.B]]);
  const forA = await rows(U.A, `select text from notifications where kind = 'mention' and text like '%Visible item%'`);
  assert.equal(forA.length, 1);
  assert.equal((await rows(U.B, `select * from notifications`)).length, 0, 'author is not notified of their own mention');
  await as(U.B, `insert into cell_values (item_id, column_id, value) values ($1, $2, $3)`, [ids.i1, ids.c1p, JSON.stringify([U.A])]);
  assert.equal((await rows(U.A, `select * from notifications where kind = 'assigned'`)).length, 1);
});
test('a mention of someone outside the company creates no notification', async () => {
  await as(U.B, `insert into updates (item_id, body, mentions) values ($1, 'hi outsider', $2)`, [ids.i1, [U.D]]);
  assert.equal((await rows(U.D, `select * from notifications`)).length, 0);
});

// ------------------------------------------------------------------ invites and account lifecycle
test('invites: only admins invite, the token is stored hashed, only the invited email can accept', async () => {
  await assert.rejects(() => as(U.B, `select public.invite_member($1, 'new@x.example', 'member', 'hash-b')`, [ids.a1]), /only admins/);
  await assert.rejects(() => as(U.A, `select public.invite_member($1, 'not-an-email', 'member', 'hash-bad')`, [ids.a1]), /invalid email/);
  await assert.rejects(() => as(U.A, `select public.invite_member($1, 'B@TEST.example', 'member', 'hash-dup')`, [ids.a1]), /already_member/);
  await as(U.A, `select public.invite_member($1, 'x@test.example', 'member', 'hash-ok')`, [ids.a1]);
  assert.equal((await rows(U.A, `select token_hash from invites`))[0].token_hash, 'hash-ok');
  assert.equal((await rows(U.B, `select * from invites`)).length, 0, 'members cannot list invites');
  await assert.rejects(() => as(U.D, `select public.accept_invite('hash-ok')`), /invite_wrong_user/);
  await assert.rejects(() => as(U.X, `select public.accept_invite('nope')`), /invite_invalid/);
  await as(U.X, `select public.accept_invite('hash-ok')`);
  assert.equal((await rows(U.X, `select role from memberships where account_id = $1 and user_id = $2`, [ids.a1, U.X]))[0].role, 'member');
  await assert.rejects(() => as(U.X, `select public.accept_invite('hash-ok')`), /invite_invalid/, 'a used invite cannot be reused');
});
test('expired invites are refused', async () => {
  await svc(`insert into invites (account_id, email, token_hash, invited_by, expires_at) values ($1, 'old@test.example', 'hash-old', $2, now() - interval '1 day')`, [ids.a1, U.A]);
  await assert.rejects(() => as(U.F, `select public.accept_invite('hash-old')`), /invite_invalid|invite_wrong_user/);
});
test('deleting your data: refused for the only admin of a team, allowed otherwise', async () => {
  await assert.rejects(() => as(U.A, `select public.delete_my_data()`), /sole_admin/);
  await svc(`update memberships set role = 'admin' where account_id = $1 and user_id = $2`, [ids.a1, U.B]);
  await as(U.A, `select public.delete_my_data()`);
  assert.equal((await svc(`select count(*)::int n from profiles where id = $1`, [U.A])).rows[0].n, 0);
  assert.equal((await svc(`select count(*)::int n from accounts where id = $1`, [ids.a1])).rows[0].n, 1, 'the team account survives');
  await as(U.D, `select public.delete_my_data()`);
  assert.equal((await svc(`select count(*)::int n from accounts where id = $1`, [ids.a2])).rows[0].n, 0, 'a one-person account is deleted with its owner');
  assert.equal((await svc(`select count(*)::int n from items where id = $1`, [ids.i2])).rows[0].n, 0, 'and its data cascades away');
});

// ------------------------------------------------------------------ anonymous visitors and public forms
test('anonymous visitors cannot read any table', async () => {
  for (const t of ['accounts', 'boards', 'items', 'forms', 'profiles', 'notifications', 'stripe_events']) {
    await assert.rejects(() => asAnon(`select * from ${t}`), /permission denied/, t);
  }
});
test('public form: closed, required, valid submission, bad input', async () => {
  const form = (await asAnon(`select public.get_public_form('main-board-form') f`)).rows[0].f;
  assert.equal(form.enabled, true);
  assert.equal((await asAnon(`select public.get_public_form('missing') f`)).rows[0].f, null);
  await assert.rejects(() => asAnon(`select public.submit_form('main-board-form', '{"name":""}')`), /required/);
  const iid = (await asAnon(`select public.submit_form('main-board-form', $1) id`, [JSON.stringify({ name: 'Banner please', [ids.c1n]: '250' })])).rows[0].id;
  assert.equal((await svc(`select name from items where id = $1`, [iid])).rows[0].name, 'Banner please');
  assert.equal(Number((await svc(`select num_value from cell_values where item_id = $1`, [iid])).rows[0].num_value), 250);
  await assert.rejects(() => asAnon(`select public.submit_form('main-board-form', $1)`, [JSON.stringify({ name: 'x'.repeat(501) })]), /too long/);
  await svc(`update forms set enabled = false where public_slug = 'main-board-form'`);
  await assert.rejects(() => asAnon(`select public.submit_form('main-board-form', '{"name":"late"}')`), /form_closed/);
  await assert.rejects(() => asAnon(`select public.submit_form('nope-nope', '{"name":"late"}')`), /form_closed/);
});
test('Stripe events: the id is unique, so a repeat delivery is detected', async () => {
  await svc(`insert into stripe_events (id, type) values ('evt_1', 'x')`);
  await assert.rejects(() => svc(`insert into stripe_events (id, type) values ('evt_1', 'x')`), /duplicate key/);
});

// ------------------------------------------------------------------ editing status labels
const L3 = (extra = []) => [{ id: 'l-todo', name: 'To do', tone: 'slate' }, { id: 'l-doing', name: 'Doing', tone: 'amber' }, { id: 'l-done', name: 'Done', tone: 'sage' }, ...extra];
async function setupLabels() {
  await svc(`update columns set settings = $1 where id = $2`, [JSON.stringify({ labels: L3() }), ids.c1s]);
  await svc(`delete from cell_values where column_id = $1`, [ids.c1s]);
  await svc(`delete from automations where board_id = $1`, [ids.b1]);
  const i2 = (await svc(`insert into items (board_id, group_id, name) values ($1, $2, 'Second') returning id`, [ids.b1, ids.g1])).rows[0].id;
  await svc(`insert into cell_values (item_id, column_id, value) values ($1, $2, '"l-doing"'), ($3, $2, '"l-done"')`, [ids.i1, ids.c1s, i2]);
  await svc(`insert into automations (board_id, name, trigger, action) values ($1, 'when doing', $2, $3), ($1, 'unrelated', $4, $5)`,
    [ids.b1, JSON.stringify({ type: 'status_changed', columnId: ids.c1s, labelId: 'l-doing' }), JSON.stringify({ type: 'notify', userId: U.A }),
     JSON.stringify({ type: 'status_changed', columnId: ids.c1s, labelId: 'l-done' }), JSON.stringify({ type: 'notify', userId: U.A })]);
  return i2;
}
const call = (user, labels, col = ids.c1s) => as(user, `select public.update_status_labels($1, $2) r`, [col, JSON.stringify(labels)]);

test('labels: renaming and recolouring keeps ids, so items keep their status', async () => {
  await setupLabels();
  await call(U.B, L3().map((l) => (l.id === 'l-doing' ? { ...l, name: 'Working', tone: 'coral' } : l)));
  const cols = (await svc(`select settings from columns where id = $1`, [ids.c1s])).rows[0].settings.labels;
  assert.deepEqual(cols.map((l) => l.name), ['To do', 'Working', 'Done']);
  assert.equal((await svc(`select count(*)::int n from cell_values where column_id = $1 and value = '"l-doing"'`, [ids.c1s])).rows[0].n, 1);
});
test('labels: removing one clears it on every item and pauses only the automations that need it', async () => {
  await setupLabels();
  const r = (await call(U.B, L3().filter((l) => l.id !== 'l-doing'))).rows[0].r;
  assert.deepEqual(r, { cleared: 1, paused: 1 });
  assert.equal((await svc(`select count(*)::int n from cell_values where column_id = $1 and value = 'null'::jsonb`, [ids.c1s])).rows[0].n, 1);
  const a = (await svc(`select name, enabled from automations where board_id = $1 order by name`, [ids.b1])).rows;
  assert.deepEqual(a.map((x) => [x.name, x.enabled]), [['unrelated', true], ['when doing', false]]);
});
test('labels: only people who can write the board may edit; another company cannot even see the column', async () => {
  await setupLabels();
  await assert.rejects(() => call(U.C, L3()), /not allowed/);                  // viewer
  await assert.rejects(() => call(U.G, L3()), /not allowed|not found/);        // guest
  await assert.rejects(() => call(U.D, L3()), /column not found/);             // other tenant
  await assert.rejects(() => as(U.B, `select public.update_status_labels($1, $2)`, [ids.c1n, '[]']), /not a status column/);
});
test('labels: invalid lists are refused and change nothing', async () => {
  await setupLabels();
  const bad = [
    [[], /at least one/], [Array.from({ length: 13 }, (_, i) => ({ id: `x${i}`, name: `L${i}`, tone: 'sage' })), /up to 12/],
    [[{ id: 'a', name: 'Same', tone: 'sage' }, { id: 'b', name: ' same ', tone: 'sky' }], /different/],
    [[{ id: 'a', name: '   ', tone: 'sage' }], /needs a name/], [[{ id: 'a', name: 'x'.repeat(31), tone: 'sage' }], /30 characters/],
    [[{ id: 'a', name: 'Ok', tone: 'neon' }], /eight colours/], [[{ id: 'a', name: 'Ok' }], /eight colours/], [[{ name: 'Ok', tone: 'sage' }], /needs an id/],
  ];
  for (const [labels, re] of bad) await assert.rejects(() => call(U.B, labels), re);
  assert.deepEqual((await svc(`select settings from columns where id = $1`, [ids.c1s])).rows[0].settings.labels.map((l) => l.id), ['l-todo', 'l-doing', 'l-done']);
});

// ------------------------------------------------------------------ saved views
test('saved views: writers create, everyone who can read the board sees them, outsiders and viewers cannot change them', async () => {
  const mk = (user, name, board = ids.b1) => as(user, `insert into saved_views (board_id, name, settings) values ($1, $2, '{"groupBy":null}') returning id, created_by`, [board, name]);
  const r = await mk(U.B, 'Blocked work');
  assert.equal(r.rows[0].created_by, U.B, 'created_by comes from the session');
  assert.equal((await rows(U.C, `select * from saved_views`)).length, 1, 'a viewer can see and use it');
  await assert.rejects(() => mk(U.C, 'viewer view'), /row-level security|permission denied/);
  await assert.rejects(() => mk(U.D, 'intruder', ids.b1), /row-level security|permission denied/);
  assert.equal((await rows(U.D, `select * from saved_views where board_id = $1`, [ids.b1])).length, 0, 'another company sees nothing');
  await touchesNothing(U.C, `delete from saved_views`);
  await touchesNothing(U.D, `update saved_views set name = 'hacked'`);
});
test('saved views: names are unique per board ignoring case, 1 to 40 characters, settings stay small', async () => {
  await assert.rejects(() => as(U.B, `insert into saved_views (board_id, name) values ($1, ' BLOCKED work ')`, [ids.b1]), /duplicate key/);
  await assert.rejects(() => as(U.B, `insert into saved_views (board_id, name) values ($1, '   ')`, [ids.b1]), /check constraint/);
  await assert.rejects(() => as(U.B, `insert into saved_views (board_id, name) values ($1, $2)`, [ids.b1, 'x'.repeat(41)]), /check constraint/);
  await assert.rejects(() => as(U.B, `insert into saved_views (board_id, name, settings) values ($1, 'big', $2)`, [ids.b1, JSON.stringify({ pad: 'x'.repeat(5000) })]), /check constraint/);
  await assert.rejects(() => as(U.B, `insert into saved_views (board_id, name, settings) values ($1, 'arr', '[]')`, [ids.b1]), /check constraint/);
  await as(U.B, `delete from saved_views where board_id = $1`, [ids.b1]);
  assert.equal((await svc(`select count(*)::int n from saved_views`)).rows[0].n, 0);
});

// ------------------------------------------------------------------ long text columns
test('long text: members can add the column; up to 5000 characters are accepted; search text keeps the first 200', async () => {
  const col = (await as(U.B, `insert into columns (board_id, type, title) values ($1, 'long_text', 'Details') returning id`, [ids.b1])).rows[0].id;
  const body = 'line one\nline two\n' + 'x'.repeat(4982);                        // exactly 5000 characters including the newlines
  await as(U.B, `insert into cell_values (item_id, column_id, value) values ($1, $2, $3)`, [ids.i1, col, JSON.stringify(body)]);
  const r = (await svc(`select value, text_value from cell_values where item_id = $1 and column_id = $2`, [ids.i1, col])).rows[0];
  assert.equal(r.value, body, 'newlines survive');
  assert.equal(r.text_value.length, 200);
  await assert.rejects(() => as(U.B, `update cell_values set value = $3 where item_id = $1 and column_id = $2`, [ids.i1, col, JSON.stringify(body + 'y')]), /limited to 5000/);
  await assert.rejects(() => as(U.C, `insert into columns (board_id, type, title) values ($1, 'long_text', 'Nope')`, [ids.b1]), /row-level security/);
  await assert.rejects(() => as(U.B, `insert into columns (board_id, type, title) values ($1, 'made_up', 'Bad')`, [ids.b1]), /check constraint/);
});

// ------------------------------------------------------------------ workspaces
test('workspaces: only admins create; names are unique; at most 20 per account', async () => {
  await svc(`insert into memberships (account_id, user_id, role) values ($1, $2, 'member') on conflict do nothing`, [ids.a3, U.X]);
  const mk = (user, name) => as(user, `select public.create_workspace($1, $2) id`, [ids.a3, name]);
  const id = (await mk(U.F, 'Client work')).rows[0].id;
  assert.equal((await rows(U.F, `select name from workspaces where id = $1`, [id]))[0].name, 'Client work');
  await assert.rejects(() => mk(U.X, 'Member made'), /only admins/);
  await assert.rejects(() => as(U.D, `select public.create_workspace($1, 'x')`, [ids.a3]), /only admins/);       // not even in this account
  await assert.rejects(() => mk(U.F, ' CLIENT work '), /duplicate key/);
  await assert.rejects(() => mk(U.F, '   '), /give the workspace a name/);
  await assert.rejects(() => mk(U.F, 'x'.repeat(81)), /80 characters/);
  for (let i = 0; i < 18; i++) await mk(U.F, `Extra ${i}`);                                                        // Studio + Client work + 18 = 20
  await assert.rejects(() => mk(U.F, 'One too many'), /workspace_limit/);
});
test('workspaces: a board can move within its account, never into another account or by a viewer', async () => {
  await svc(`update accounts set plan = 'basic' where id = $1`, [ids.a3]);           // the Free board limit is not what this test is about
  const ws2 = (await svc(`select id from workspaces where account_id = $1 and name = 'Client work'`, [ids.a3])).rows[0].id;
  const b = (await svc(`insert into boards (account_id, workspace_id, name) values ($1, $2, 'Movable') returning id`, [ids.a3, ids.w3])).rows[0].id;
  await as(U.F, `update boards set workspace_id = $1 where id = $2`, [ws2, b]);
  assert.equal((await svc(`select workspace_id from boards where id = $1`, [b])).rows[0].workspace_id, ws2);
  await assert.rejects(() => as(U.F, `update boards set workspace_id = $1 where id = $2`, [ids.w1, b]), /different account/);
  await assert.rejects(() => svc(`insert into boards (account_id, workspace_id, name) values ($1, $2, 'Wrong place')`, [ids.a3, ids.w1]), /different account/);
  await svc(`update memberships set role = 'viewer' where account_id = $1 and user_id = $2`, [ids.a3, U.X]);
  await touchesNothing(U.X, `update boards set workspace_id = $1 where id = $2`, [ids.w3, b]);                  // a viewer cannot move it
  await svc(`delete from boards where id = $1`, [b]);
});
test('workspaces: deleting needs an admin, refuses the last one, and takes its boards and items with it', async () => {
  const ws2 = (await svc(`select id from workspaces where account_id = $1 and name = 'Client work'`, [ids.a3])).rows[0].id;
  const b = (await svc(`insert into boards (account_id, workspace_id, name) values ($1, $2, 'Doomed') returning id`, [ids.a3, ws2])).rows[0].id;
  const g = (await svc(`insert into groups (board_id, title) values ($1, 'G') returning id`, [b])).rows[0].id;
  await svc(`insert into items (board_id, group_id, name) values ($1, $2, 'one'), ($1, $2, 'two')`, [b, g]);
  await assert.rejects(() => as(U.X, `select public.delete_workspace($1)`, [ws2]), /only admins/);
  await assert.rejects(() => as(U.D, `select public.delete_workspace($1)`, [ws2]), /workspace not found/);       // another company cannot even see it
  const r = (await as(U.F, `select public.delete_workspace($1) r`, [ws2])).rows[0].r;
  assert.deepEqual(r, { boards: 1, items: 2 });
  assert.equal((await svc(`select count(*)::int n from items where board_id = $1`, [b])).rows[0].n, 0);
  await svc(`delete from workspaces where account_id = $1 and id <> $2`, [ids.a3, ids.w3]);
  await assert.rejects(() => as(U.F, `select public.delete_workspace($1)`, [ids.w3]), /last_workspace/);
});

// ------------------------------------------------------------------ subitems
test('subitems: one level, same board, always in the parent group; the parent takes them along and deletes them', async () => {
  const parent = (await svc(`insert into items (board_id, group_id, name) values ($1, $2, 'Parent') returning id`, [ids.b1, ids.g1])).rows[0].id;
  const other = (await svc(`insert into groups (board_id, title) values ($1, 'Other group') returning id`, [ids.b1])).rows[0].id;
  // a member makes a subitem and lies about the group: it still lands in the parent's group
  const kid = (await as(U.B, `insert into items (board_id, group_id, name, parent_item_id) values ($1, $2, 'Child', $3) returning id`, [ids.b1, other, parent])).rows[0].id;
  assert.equal((await svc(`select group_id from items where id = $1`, [kid])).rows[0].group_id, ids.g1);
  // no grandchildren, no self-parent, no cross-board parent, a parent cannot become a child
  await assert.rejects(() => as(U.B, `insert into items (board_id, group_id, name, parent_item_id) values ($1, $2, 'Grandchild', $3)`, [ids.b1, ids.g1, kid]), /cannot have subitems/);
  await assert.rejects(() => svc(`update items set parent_item_id = id where id = $1`, [kid]), /own parent/);
  await assert.rejects(() => as(U.B, `insert into items (board_id, group_id, name, parent_item_id) values ($1, $2, 'Wrong board', $3)`, [ids.b1, ids.g1, ids.i2]), /same board|row-level security|not found/);
  await assert.rejects(() => svc(`update items set parent_item_id = $2 where id = $1`, [parent, kid]), /cannot have subitems|cannot become a subitem/);
  // viewers cannot make subitems
  await assert.rejects(() => as(U.C, `insert into items (board_id, group_id, name, parent_item_id) values ($1, $2, 'viewer child', $3)`, [ids.b1, ids.g1, parent]), /row-level security/);
  // moving the parent moves the child; deleting the parent deletes the child
  await as(U.B, `update items set group_id = $1 where id = $2`, [other, parent]);
  assert.equal((await svc(`select group_id from items where id = $1`, [kid])).rows[0].group_id, other);
  await as(U.B, `delete from items where id = $1`, [parent]);
  assert.equal((await svc(`select count(*)::int n from items where id = $1`, [kid])).rows[0].n, 0);
});

// ------------------------------------------------------------------ search
const sa = (user, q, ...rest) => as(user, `select * from public.search_all($1${rest.length ? ', $2, $3' : ''})`, [q, ...rest]).then((r) => r.rows);
test('search: finds boards and items the person may read, and nothing from other companies', async () => {
  // a second company with its own data (the original second company was deleted by an earlier test)
  const Y = u(8);
  await svc(`insert into auth.users (id, email, raw_user_meta_data) values ($1, 'y@test.example', '{"name":"User Y"}')`, [Y]);
  const acc2 = (await svc(`insert into accounts (name, plan) values ('Zoo Co', 'basic') returning id`)).rows[0].id;
  await svc(`insert into memberships (account_id, user_id, role) values ($1, $2, 'admin')`, [acc2, Y]);
  const ws2 = (await svc(`insert into workspaces (account_id, name) values ($1, 'Zoo') returning id`, [acc2])).rows[0].id;
  const bz = (await svc(`insert into boards (account_id, workspace_id, name) values ($1, $2, 'Zoo board') returning id`, [acc2, ws2])).rows[0].id;
  const gz = (await svc(`insert into groups (board_id, title) values ($1, 'G') returning id`, [bz])).rows[0].id;
  await svc(`insert into items (board_id, group_id, name) values ($1, $2, 'Zebra crossing study'), ($3, $4, 'Zebra herd count')`, [ids.b1, ids.g1, bz, gz]);
  const mine = await sa(U.B, 'zebra');
  assert.deepEqual(mine.map((r) => r.title), ['Zebra crossing study']);
  assert.deepEqual((await sa(Y, 'zebra')).map((r) => r.title), ['Zebra herd count'], 'another company only finds its own');
  assert.equal((await sa(U.C, 'zebra')).length, 1, 'a viewer can search');
  assert.equal((await sa(U.G, 'zebra')).length, 1, 'a guest finds only what they can read');
  assert.equal((await sa(U.C, 'private')).filter((r) => r.kind === 'board').length, 0, 'a private board stays hidden from a viewer');
  assert.equal((await sa(U.B, 'private')).filter((r) => r.kind === 'board').length, 1, 'but an admin finds it');
});
test('search: ignores case and accents, needs every word, treats % and _ as ordinary characters, caps results', async () => {
  await svc(`insert into items (board_id, group_id, name) values ($1, $2, 'Café menu redesign'), ($1, $2, '100% done_ok'), ($1, $2, 'Something else')`, [ids.b1, ids.g1]);
  assert.deepEqual((await sa(U.B, 'CAFE')).map((r) => r.title), ['Café menu redesign']);
  assert.deepEqual((await sa(U.B, 'menu café')).map((r) => r.title), ['Café menu redesign']);
  assert.equal((await sa(U.B, 'café zebra')).length, 0);
  assert.deepEqual((await sa(U.B, '100%')).map((r) => r.title), ['100% done_ok']);
  assert.equal((await sa(U.B, '%')).filter((r) => r.title === 'Something else').length, 0, 'a lone % is not a wildcard');
  assert.equal((await sa(U.B, 'done_')).length, 1);
  assert.equal((await sa(U.B, 'd_ne')).length, 0, '_ is not a wildcard');
  assert.equal((await sa(U.B, '')).length, 0); assert.equal((await sa(U.B, '   ')).length, 0);
  for (let i = 0; i < 30; i++) await svc(`insert into items (board_id, group_id, name) values ($1, $2, $3)`, [ids.b1, ids.g1, `bulk ${i}`]);
  assert.equal((await sa(U.B, 'bulk')).length, 20, 'default cap');
  assert.equal((await sa(U.B, 'bulk', 6, 5)).length, 5, 'asked-for cap');
});
test('search: subitems are found and labelled as subitems', async () => {
  const p = (await svc(`insert into items (board_id, group_id, name) values ($1, $2, 'Quokka parent') returning id`, [ids.b1, ids.g1])).rows[0].id;
  await svc(`insert into items (board_id, group_id, name, parent_item_id) values ($1, $2, 'Quokka child', $3)`, [ids.b1, ids.g1, p]);
  assert.deepEqual((await sa(U.B, 'quokka')).map((r) => r.kind).sort(), ['item', 'subitem']);
});
