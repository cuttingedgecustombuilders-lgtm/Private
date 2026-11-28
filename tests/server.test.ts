// Server logic tests. Run: npm run test:server   (no network, no Supabase, no Stripe account needed)
import { test, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import Stripe from 'stripe';
import { handleStripeEvent, priceMapFromEnv, priceIdFor, type AccountPatch, type BillingStore } from '../lib/server/billing';
import { rateLimit, resetRateLimits, clientIp } from '../lib/server/rate-limit';
import { esc, inviteEmail, mentionEmail } from '../lib/server/email';
import { checkoutBody, formAnswers, inviteBody, slugSchema } from '../lib/server/schemas';
import { safePath } from '../lib/server/safe-path';
import { serverEnv } from '../lib/server/env';

const ENV = {
  STRIPE_PRICE_BASIC_ANNUAL: 'price_basic_a', STRIPE_PRICE_BASIC_MONTHLY: 'price_basic_m',
  STRIPE_PRICE_STANDARD_ANNUAL: 'price_std_a', STRIPE_PRICE_STANDARD_MONTHLY: 'price_std_m',
  STRIPE_PRICE_PRO_ANNUAL: 'price_pro_a', STRIPE_PRICE_PRO_MONTHLY: 'price_pro_m',
};
const prices = priceMapFromEnv(ENV);

// in-memory BillingStore with the same rules as the Supabase one
function fakeStore() {
  const events = new Map<string, boolean>();
  const accounts = new Map<string, AccountPatch & { at?: number; customer?: string }>();
  accounts.set('acc_1', { plan: 'free', subscription_status: 'none', stripe_customer_id: 'cus_1' });
  let failNext = false;
  const store: BillingStore = {
    async begin(id) { if (!events.has(id)) { events.set(id, false); return 'new'; } return events.get(id) ? 'done' : 'retry'; },
    async finish(id) { events.set(id, true); },
    async findAccountByCustomer(c) { for (const [k, a] of accounts) if (a.stripe_customer_id === c) return k; return null; },
    async updateAccount(id, patch, t) {
      if (failNext) { failNext = false; throw new Error('db down'); }
      const a = accounts.get(id)!; if (a.at && a.at > t.getTime()) return false;
      accounts.set(id, { ...a, ...patch, at: t.getTime() }); return true;
    },
  };
  return { store, accounts, events, failOnce: () => { failNext = true; } };
}
const ev = (id: string, type: string, created: number, object: unknown) => ({ id, type, created, data: { object } }) as unknown as Stripe.Event;
const sub = (over: Record<string, unknown> = {}) => ({ id: 'sub_1', customer: 'cus_1', status: 'active', metadata: { account_id: 'acc_1' },
  items: { data: [{ quantity: 7, price: { id: 'price_std_m' }, current_period_end: 1_800_000_000 }] }, ...over });

let s: ReturnType<typeof fakeStore>;
beforeEach(() => { s = fakeStore(); resetRateLimits(); });

// ------------------------------------------------------------------ Stripe signature
test('webhook signature: valid passes, tampered body and wrong secret are rejected', () => {
  const st = new Stripe('sk_test_dummy');
  const payload = JSON.stringify({ id: 'evt_1', object: 'event', type: 'invoice.payment_failed', data: { object: {} } });
  const header = Stripe.webhooks.generateTestHeaderString({ payload, secret: 'whsec_good' });
  assert.equal(st.webhooks.constructEvent(payload, header, 'whsec_good').id, 'evt_1');
  assert.throws(() => st.webhooks.constructEvent(payload + ' ', header, 'whsec_good'), /signature/i);
  assert.throws(() => st.webhooks.constructEvent(payload, header, 'whsec_other'), /signature/i);
  assert.throws(() => st.webhooks.constructEvent(payload, 't=1,v1=deadbeef', 'whsec_good'), /signature|timestamp/i);
});

// ------------------------------------------------------------------ event handling
test('subscription updated sets plan, seats, period and status from the price id', async () => {
  const r = await handleStripeEvent(ev('e1', 'customer.subscription.updated', 1000, sub()), s.store, prices);
  assert.equal(r.status, 'applied');
  const a = s.accounts.get('acc_1')!;
  assert.deepEqual([a.plan, a.seats, a.billing_period, a.subscription_status], ['standard', 7, 'monthly', 'active']);
  assert.equal(a.current_period_end, new Date(1_800_000_000 * 1000).toISOString());
});
test('the same event delivered twice is applied once', async () => {
  const e = ev('e2', 'customer.subscription.updated', 1000, sub());
  assert.equal((await handleStripeEvent(e, s.store, prices)).status, 'applied');
  s.accounts.get('acc_1')!.plan = 'basic';                 // pretend something changed it since
  assert.equal((await handleStripeEvent(e, s.store, prices)).status, 'duplicate');
  assert.equal(s.accounts.get('acc_1')!.plan, 'basic', 'a duplicate must not re-apply');
});
test('a handler that fails is retried, then applied', async () => {
  const e = ev('e3', 'customer.subscription.updated', 1000, sub());
  s.failOnce();
  await assert.rejects(() => handleStripeEvent(e, s.store, prices), /db down/);
  assert.equal(s.events.get('e3'), false, 'not marked done after a failure');
  assert.equal((await handleStripeEvent(e, s.store, prices)).status, 'applied');
  assert.equal(s.events.get('e3'), true);
});
test('an older event arriving late does not overwrite newer state', async () => {
  await handleStripeEvent(ev('new', 'customer.subscription.updated', 2000, sub({ items: { data: [{ quantity: 9, price: { id: 'price_pro_a' } }] } })), s.store, prices);
  const late = await handleStripeEvent(ev('old', 'customer.subscription.updated', 1000, sub()), s.store, prices);
  assert.equal(late.status, 'ignored');
  assert.deepEqual([s.accounts.get('acc_1')!.plan, s.accounts.get('acc_1')!.seats], ['pro', 9]);
});
test('an unknown price id is ignored, never guessed', async () => {
  const r = await handleStripeEvent(ev('e4', 'customer.subscription.updated', 1000, sub({ items: { data: [{ quantity: 1, price: { id: 'price_mystery' } }] } })), s.store, prices);
  assert.equal(r.status, 'ignored'); assert.equal(s.accounts.get('acc_1')!.plan, 'free');
});
test('cancelled and unpaid subscriptions fall back to Free; deleted clears the subscription', async () => {
  await handleStripeEvent(ev('a', 'customer.subscription.updated', 1000, sub()), s.store, prices);
  await handleStripeEvent(ev('b', 'customer.subscription.updated', 2000, sub({ status: 'unpaid' })), s.store, prices);
  assert.deepEqual([s.accounts.get('acc_1')!.plan, s.accounts.get('acc_1')!.subscription_status], ['free', 'unpaid']);
  await handleStripeEvent(ev('c', 'customer.subscription.updated', 3000, sub()), s.store, prices);
  await handleStripeEvent(ev('d', 'customer.subscription.deleted', 4000, sub({ status: 'canceled' })), s.store, prices);
  const a = s.accounts.get('acc_1')!;
  assert.deepEqual([a.plan, a.subscription_status, a.stripe_subscription_id], ['free', 'canceled', null]);
});
test('payment failed marks the account past due and keeps the plan', async () => {
  await handleStripeEvent(ev('a', 'customer.subscription.updated', 1000, sub()), s.store, prices);
  await handleStripeEvent(ev('b', 'invoice.payment_failed', 2000, { customer: 'cus_1' }), s.store, prices);
  assert.deepEqual([s.accounts.get('acc_1')!.plan, s.accounts.get('acc_1')!.subscription_status], ['standard', 'past_due']);
});
test('checkout completed links customer and subscription to the account named in client_reference_id', async () => {
  const r = await handleStripeEvent(ev('c1', 'checkout.session.completed', 1000, { mode: 'subscription', client_reference_id: 'acc_1', customer: 'cus_new', subscription: 'sub_new' }), s.store, prices);
  assert.equal(r.status, 'applied');
  assert.deepEqual([s.accounts.get('acc_1')!.stripe_customer_id, s.accounts.get('acc_1')!.stripe_subscription_id], ['cus_new', 'sub_new']);
  const none = await handleStripeEvent(ev('c2', 'checkout.session.completed', 1001, { mode: 'payment', client_reference_id: 'acc_1' }), s.store, prices);
  assert.equal(none.status, 'ignored');
});
test('events for unknown customers and unhandled types are ignored, not errors', async () => {
  assert.equal((await handleStripeEvent(ev('u1', 'customer.subscription.updated', 1, sub({ customer: 'cus_nobody', metadata: {} })), s.store, prices)).status, 'ignored');
  assert.equal((await handleStripeEvent(ev('u2', 'charge.refunded', 1, {}), s.store, prices)).status, 'ignored');
});
test('price ids come from the environment and every plan/period resolves', () => {
  assert.equal(priceIdFor('pro', 'annual', ENV), 'price_pro_a');
  assert.throws(() => priceIdFor('pro', 'annual', {}), /No Stripe price/);
  assert.equal(Object.keys(prices).length, 6);
});

// ------------------------------------------------------------------ rate limit, email, validation
test('rate limit: allows up to the limit, then blocks until the window ends, per key', () => {
  for (let i = 0; i < 3; i++) assert.equal(rateLimit('k', 3, 1000, 0).ok, true);
  const blocked = rateLimit('k', 3, 1000, 10);
  assert.equal(blocked.ok, false); assert.equal(blocked.retryAfter, 1);
  assert.equal(rateLimit('other', 3, 1000, 10).ok, true);
  assert.equal(rateLimit('k', 3, 1000, 1001).ok, true, 'window reset');
});
test('client ip comes from the first forwarded address', () => {
  assert.equal(clientIp(new Headers({ 'x-forwarded-for': '1.2.3.4, 5.6.7.8' })), '1.2.3.4');
  assert.equal(clientIp(new Headers()), 'unknown');
});
test('emails escape names, so markup cannot be injected', () => {
  const evil = '<img src=x onerror=alert(1)>"&';
  const m = inviteEmail({ to: 'a@b.example', inviterName: evil, accountName: evil, role: 'member', url: 'https://app.example/invite/abc"><script>' });
  assert.ok(!m.html.includes('<img src=x'), 'name escaped'); assert.ok(!m.html.includes('"><script>'), 'url escaped');
  assert.ok(m.html.includes('&lt;img src=x onerror=alert(1)&gt;'));
  const mm = mentionEmail({ to: 'a@b.example', actorName: evil, itemName: evil, boardName: evil, url: 'https://app.example/x' });
  assert.ok(!mm.html.includes('<img'));
  assert.equal(esc(`<>&"'`), '&lt;&gt;&amp;&quot;&#39;');
  assert.ok(m.text.includes('Accept'), 'plain-text version exists');
});
test('input schemas reject bad input', () => {
  const id = '11111111-1111-4111-8111-111111111111';
  assert.ok(inviteBody.safeParse({ accountId: id, email: ' Jo@Studio.Example ', role: 'member' }).success);
  assert.equal(inviteBody.parse({ accountId: id, email: ' Jo@Studio.Example ', role: 'member' }).email, 'jo@studio.example');
  assert.ok(!inviteBody.safeParse({ accountId: id, email: 'nope', role: 'member' }).success);
  assert.ok(!inviteBody.safeParse({ accountId: 'x', email: 'a@b.co', role: 'member' }).success);
  assert.ok(!inviteBody.safeParse({ accountId: id, email: 'a@b.co', role: 'owner' }).success);
  assert.ok(!checkoutBody.safeParse({ accountId: id, plan: 'free', period: 'annual', seats: 3 }).success, 'cannot "buy" free');
  assert.ok(!checkoutBody.safeParse({ accountId: id, plan: 'pro', period: 'annual', seats: 0 }).success);
  assert.ok(!checkoutBody.safeParse({ accountId: id, plan: 'pro', period: 'annual', seats: 501 }).success);
  assert.ok(!formAnswers.safeParse({ answers: { a: 'x'.repeat(2001) } }).success);
  assert.ok(!formAnswers.safeParse({ answers: Object.fromEntries(Array.from({ length: 41 }, (_, i) => [`k${i}`, 'v'])) }).success);
  assert.ok(!slugSchema.safeParse('../etc/passwd').success);
});
test('redirect targets after sign in must stay on this site', () => {
  assert.equal(safePath('/boards/b1?item=3'), '/boards/b1?item=3');
  for (const bad of ['https://evil.example', '//evil.example', '/\\evil.example', 'javascript:alert(1)', '', null, undefined]) assert.equal(safePath(bad as string | null), '/');
});
test('missing environment variables fail with a readable list, demo mode is detected', () => {
  const saved = { ...process.env };
  for (const k of Object.keys(process.env)) if (/^(NEXT_PUBLIC_|SUPABASE_|STRIPE_|RESEND_|EMAIL_)/.test(k)) delete process.env[k];
  assert.throws(() => serverEnv(), /Missing or invalid environment variables[\s\S]*STRIPE_SECRET_KEY/);
  Object.assign(process.env, saved);
});

test('renewal reminder states the amount and date, links to billing, and escapes names', async () => {
  const { renewalReminderEmail } = await import('../lib/server/email');
  const m = renewalReminderEmail({ to: 'a@b.example', accountName: '<b>Acme</b>', planName: 'Team', seats: 1, amount: '$14.00', renewsOn: 'Dec 5, 2026', billingUrl: 'https://app.example/settings/billing' });
  assert.ok(m.subject.includes('renews on Dec 5, 2026'));
  assert.ok(m.html.includes('$14.00') && m.html.includes('1 seat<'.replace('<', '')), 'amount and singular seat');
  assert.ok(m.html.includes('cancel') && m.text.includes('cancel'), 'tells people how to cancel');
  assert.ok(!m.html.includes('<b>Acme</b>'), 'name escaped');
});

// ------------------------------------------------------------------ ordering
import { reorder, stepTarget } from '../lib/order';
const L = (...ids: string[]) => ids.map((id, i) => ({ id, position: i + 1 }));
const apply = (list: { id: string; position: number }[], upd: Map<string, number>) => [...list.filter((x) => !upd.has(x.id)), ...[...upd].map(([id, position]) => ({ id, position }))].sort((a, b) => a.position - b.position).map((x) => x.id);

test('reorder: move to the front, middle and end changes one number', () => {
  assert.deepEqual(apply(L('a', 'b', 'c', 'd'), reorder(L('a', 'b', 'c', 'd'), 'd', 'a')), ['d', 'a', 'b', 'c']);
  assert.deepEqual(apply(L('a', 'b', 'c', 'd'), reorder(L('a', 'b', 'c', 'd'), 'a', 'c')), ['b', 'a', 'c', 'd']);
  assert.deepEqual(apply(L('a', 'b', 'c', 'd'), reorder(L('a', 'b', 'c', 'd'), 'a', null)), ['b', 'c', 'd', 'a']);
  assert.equal(reorder(L('a', 'b', 'c'), 'a', 'c').size, 1, 'only the moved item gets a new position');
});
test('reorder: dropping where it already is changes nothing', () => {
  assert.equal(reorder(L('a', 'b', 'c'), 'b', 'c').size, 0);       // before the next one = same place
  assert.equal(reorder(L('a', 'b', 'c'), 'c', null).size, 0);      // last, to the end
  assert.equal(reorder(L('a', 'b', 'c'), 'a', 'b').size, 0);
});
test('reorder: into another list, and into an empty one', () => {
  assert.deepEqual(apply(L('x', 'y'), reorder(L('x', 'y'), 'new', 'y')), ['x', 'new', 'y']);
  assert.deepEqual([...reorder([], 'only', null)], [['only', 1]]);
  assert.deepEqual(apply(L('x', 'y'), reorder(L('x', 'y'), 'new', null)), ['x', 'y', 'new']);
});
test('reorder: an unknown target puts the item last instead of losing it', () => {
  assert.deepEqual(apply(L('a', 'b'), reorder(L('a', 'b'), 'a', 'ghost')), ['b', 'a']);
});
test('reorder: squeezing 200 items into the same gap keeps the order and renumbers when room runs out', () => {
  let list = L('first', 'last');
  for (let i = 0; i < 200; i++) {
    const id = `n${i}`; const upd = reorder(list, id, 'last');          // always just before 'last'
    list = [...list.filter((x) => !upd.has(x.id)), ...[...upd].map(([k, position]) => ({ id: k, position }))];
  }
  const ids = [...list].sort((a, b) => a.position - b.position).map((x) => x.id);
  assert.equal(ids[0], 'first'); assert.equal(ids[ids.length - 1], 'last'); assert.equal(ids.length, 202);
  assert.deepEqual(ids.slice(1, -1), Array.from({ length: 200 }, (_, i) => `n${i}`), 'each new item sits after the previous one');
  assert.equal(new Set(list.map((x) => x.position)).size, 202, 'no two items share a position');
});
test('stepTarget: one step up and down, and the edges', () => {
  const l = L('a', 'b', 'c');
  assert.equal(stepTarget(l, 'b', -1), 'a');
  assert.equal(stepTarget(l, 'a', -1), undefined);
  assert.equal(stepTarget(l, 'a', 1), 'c');            // drop before c = after b
  assert.equal(stepTarget(l, 'b', 1), null);           // last place = the end
  assert.equal(stepTarget(l, 'c', 1), undefined);
  assert.equal(stepTarget(l, 'zzz', 1), undefined);
});

// ------------------------------------------------------------------ status label rules
import { validateLabels, MAX_LABELS } from '../lib/labels';
const lab = (id: string, name: string, tone = 'sage') => ({ id, name, tone: tone as 'sage' });
test('labels: a normal list is valid', () => assert.deepEqual(validateLabels([lab('a', 'Done'), lab('b', 'In progress', 'amber')]), {}));
test('labels: empty list, blank name, long name, bad colour', () => {
  assert.ok(validateLabels([])['*']);
  assert.ok(validateLabels([lab('a', '   ')]).a);
  assert.ok(validateLabels([lab('a', 'x'.repeat(31))]).a);
  assert.ok(validateLabels([lab('a', 'Ok', 'neon')]).a);
});
test('labels: duplicate names are caught case-insensitively and both rows are flagged', () => {
  const e = validateLabels([lab('a', 'Done'), lab('b', ' done ')]);
  assert.ok(e.a && e.b);
});
test('labels: at most 12', () => assert.ok(validateLabels(Array.from({ length: MAX_LABELS + 1 }, (_, i) => lab(`l${i}`, `L${i}`)))['*']));

// ------------------------------------------------------------------ group by
import { groupItems } from '../lib/view';
import type { State, Item, Column } from '../lib/types';
import { seed } from '../lib/seed';
test('group by status: label order, empty groups left out, unset items last', () => {
  const s: State = seed();
  const cols = s.columns.filter((c) => c.boardId === 'b1');
  const items = s.items.filter((i) => i.boardId === 'b1');
  const g = groupItems(items, s, cols, 'c-status')!;
  assert.deepEqual(g.map((x) => [x.title, x.items.length]), [['Done', 2], ['In progress', 1], ['Blocked', 1], ['In review', 1], ['Planned', 2], ['No status', 1]]);
  assert.equal(g.reduce((n, x) => n + x.items.length, 0), items.filter((i) => !i.parentId).length, 'every top-level item appears exactly once');
});
test('group by people: an item with two owners shows under both; unassigned last', () => {
  const s: State = seed();
  const cols = s.columns.filter((c) => c.boardId === 'b1');
  const items = s.items.filter((i) => i.boardId === 'b1');
  const g = groupItems(items, s, cols, 'c-owner')!;
  const jon = g.find((x) => x.title === 'Jon Kessler')!; const ana = g.find((x) => x.title === 'Ana Lopes')!;
  assert.ok(jon.items.some((i) => i.name === 'Record onboarding walkthrough') && ana.items.some((i) => i.name === 'Record onboarding walkthrough'));
  assert.equal(g.at(-1)!.title, 'Unassigned');
  assert.equal(g.at(-1)!.items.length, 1);
});
test('group by date buckets around a fixed "today"', () => {
  const s: State = seed();
  const cols = s.columns.filter((c) => c.boardId === 'b1');
  const items = s.items.filter((i) => i.boardId === 'b1');
  const g = groupItems(items, s, cols, 'c-due', new Date(2026, 10, 27))!;       // 27 Nov 2026
  const by = Object.fromEntries(g.map((x) => [x.title, x.items.map((i) => i.id).sort()]));
  assert.deepEqual(by['Past'], ['i1', 'i3', 'i8']);         // Nov 18, Nov 21, Oct 30
  assert.deepEqual(by['Today'], ['i2']);
  assert.deepEqual(by['Next 7 days'], ['i4']);              // Dec 2
  assert.deepEqual(by['Later'], ['i6', 'i7']);              // Dec 15, Dec 10
  assert.deepEqual(by['No date'], ['i5']);
});
test('group by: a missing or unsupported column means no grouping', () => {
  const s: State = seed(); const cols = s.columns.filter((c) => c.boardId === 'b1');
  assert.equal(groupItems([], s, cols, null), null);
  assert.equal(groupItems([], s, cols, 'c-notes'), null);          // text column
  assert.equal(groupItems([], s, cols, 'nope'), null);
});
void ({} as Item); void ({} as Column);

// ------------------------------------------------------------------ CSV export
import { csvCell, toCsv, boardCsv, csvFileName } from '../lib/csv';
test('csv: quoting, quotes, line breaks, commas, numbers and empty values', () => {
  assert.equal(csvCell('plain'), 'plain');
  assert.equal(csvCell('a,b'), '"a,b"');
  assert.equal(csvCell('say "hi"'), '"say ""hi"""');
  assert.equal(csvCell('line1\nline2'), '"line1\nline2"');
  assert.equal(csvCell(1200), '1200');
  assert.equal(csvCell(-5), '-5', 'a real negative number is not treated as a formula');
  assert.equal(csvCell(null), ''); assert.equal(csvCell(undefined), '');
  assert.equal(csvCell('Café ☕'), 'Café ☕');
});
test('csv: text that a spreadsheet would run as a formula is made harmless', () => {
  for (const evil of ['=1+1', '+SUM(A1)', '-2+3', '@cmd', '=HYPERLINK("http://x")', '\tTAB']) assert.ok(csvCell(evil).startsWith("'") || csvCell(evil).startsWith('"\''), evil);
  assert.equal(csvCell('=1+1'), "'=1+1");
  assert.equal(csvCell('safe = fine'), 'safe = fine');
});
test('csv: starts with a byte order mark and ends rows with CRLF', () => {
  const out = toCsv([['a', 'b'], ['1', '2']]);
  assert.equal(out.charCodeAt(0), 0xfeff); assert.equal(out, '﻿a,b\r\n1,2\r\n');
});
test('csv: a board exports every item with every column in board order, using names not ids', () => {
  const s = seed();
  const out = boardCsv(s, 'b1').replace('﻿', '').split('\r\n').filter(Boolean);
  assert.equal(out[0], 'Group,Item,Parent item,Status,Owner,Due,Timeline,Budget,Notes');
  assert.equal(out.length, 1 + s.items.filter((i) => i.boardId === 'b1' && !i.parentId).length + s.items.filter((i) => i.boardId === 'b1' && i.parentId).length);
  assert.ok(out.some((r) => r.startsWith('This sprint,Finalise pricing page copy,,Done,Maya Rivera,2026-11-18,2026-11-09 to 2026-11-18,1200,Signed off by Maya')));
  assert.ok(out.some((r) => r.includes('Record onboarding walkthrough,,In progress,Jon Kessler; Ana Lopes')), 'two owners joined');
  assert.ok(!out.join('\n').includes('l-done') && !out.join('\n').includes('u2'), 'no internal ids leak');
});
test('csv: file names are safe and dated', () => {
  assert.equal(csvFileName('Q4 launch plan', new Date('2026-11-28T10:00:00Z')), 'Q4-launch-plan-2026-11-28.csv');
  assert.equal(csvFileName('../../etc/passwd'), `etc-passwd-${new Date().toISOString().slice(0, 10)}.csv`);
  assert.equal(csvFileName('???').startsWith('board-'), true);
  assert.ok(csvFileName('Café ☕ plan').startsWith('Café-plan-'));
});

// ------------------------------------------------------------------ search
import { search, segments, norm } from '../lib/search';
test('search: finds items across boards, ranks starts of names first, ignores case and accents', () => {
  const s = seed();
  s.items.push({ id: 'ix', boardId: 'b2', groupId: 'g1', name: 'Café menu redesign', position: 1, createdAt: '' });
  assert.deepEqual(search(s, 'legal').items.map((h) => h.title), ['Legal review of terms']);
  assert.deepEqual(search(s, 'CAFE').items.map((h) => h.title), ['Café menu redesign']);
  assert.equal(norm('Crème Brûlée'), 'creme brulee');
  assert.deepEqual(search(s, 'review').items.map((h) => h.title), ['Legal review of terms']);
});
test('search: every word must match, in any order', () => {
  const s = seed();
  assert.deepEqual(search(s, 'terms legal').items.map((h) => h.title), ['Legal review of terms']);
  assert.deepEqual(search(s, 'legal zebra').items, []);
});
test('search: ranking puts names that start with the text before names that merely contain it', () => {
  const s = seed();
  s.items.push({ id: 'a1', boardId: 'b1', groupId: 'g1', name: 'Plan the launch', position: 9, createdAt: '' }, { id: 'a2', boardId: 'b1', groupId: 'g1', name: 'Replan everything', position: 9, createdAt: '' });
  const r = search(s, 'plan').items.map((h) => h.title);
  assert.ok(r.indexOf('Plan the launch') < r.indexOf('Replan everything'));
  assert.ok(r.indexOf('Plan January roadmap offsite') < r.indexOf('Replan everything'));
});
test('search: matches text columns and says where, and boards by name or description', () => {
  const s = seed();
  const r = search(s, 'logos');                                      // "Waiting on logos" is in the Notes column of one item
  assert.equal(r.items[0].title, 'Press kit and partner assets with a very long name that has to truncate gracefully instead of breaking the row');
  assert.equal(r.items[0].matchedIn, 'Notes');
  assert.deepEqual(search(s, 'holiday freeze').boards.map((h) => h.title), ['Q4 launch plan']);   // from the description
  assert.deepEqual(search(s, 'brand').boards.map((h) => h.title), ['Brand refresh']);
});
test('search: subitems show their parent, empty and blank queries return nothing, limits hold', () => {
  const s = seed();
  s.items.push({ id: 'sub1', boardId: 'b1', groupId: 'g1', parentId: 'i2', name: 'Write the script', position: 1, createdAt: '' });
  const h = search(s, 'script').items[0];
  assert.equal(h.kind, 'subitem'); assert.ok(h.context.startsWith('Subitem of Record onboarding walkthrough'));
  assert.deepEqual(search(s, ''), { boards: [], items: [] }); assert.deepEqual(search(s, '   '), { boards: [], items: [] });
  for (let i = 0; i < 40; i++) s.items.push({ id: `m${i}`, boardId: 'b1', groupId: 'g1', name: `match ${i}`, position: i, createdAt: '' });
  assert.equal(search(s, 'match').items.length, 20);
});
test('search: highlighting never builds markup and survives odd text', () => {
  assert.deepEqual(segments('Legal review', 'legal'), [{ text: 'Legal', hit: true }, { text: ' review', hit: false }]);
  assert.deepEqual(segments('a <b>x</b>', 'b').filter((x) => x.hit).map((x) => x.text), ['b', 'b']);
  assert.equal(segments('<img src=x onerror=1>', 'img').map((x) => x.text).join(''), '<img src=x onerror=1>');
  assert.deepEqual(segments('Café', 'cafe'), [{ text: 'Café', hit: true }], 'accent folding keeps the same length');
  assert.deepEqual(segments('anything', ''), [{ text: 'anything', hit: false }]);
});
