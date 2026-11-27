import type Stripe from 'stripe';
import type { PaidPlan, Period } from '../plans';
import { PAID_PLANS } from '../plans';

// Subscription status lives in OUR database and is changed only here, from verified Stripe events.
// The browser never says what plan it is on.

export interface PriceMap { [priceId: string]: { plan: PaidPlan; period: Period } }
export function priceMapFromEnv(e: Record<string, string | undefined>): PriceMap {
  const m: PriceMap = {};
  for (const plan of PAID_PLANS) for (const period of ['annual', 'monthly'] as const) {
    const id = e[`STRIPE_PRICE_${plan.toUpperCase()}_${period.toUpperCase()}`];
    if (id) m[id] = { plan, period };
  }
  return m;
}
export function priceIdFor(plan: PaidPlan, period: Period, e: Record<string, string | undefined>): string {
  const id = e[`STRIPE_PRICE_${plan.toUpperCase()}_${period.toUpperCase()}`];
  if (!id) throw new Error(`No Stripe price configured for ${plan}/${period}`);
  return id;
}

export type DbStatus = 'none' | 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid' | 'incomplete';
export interface AccountPatch {
  plan?: 'free' | PaidPlan; seats?: number; billing_period?: Period;
  stripe_customer_id?: string | null; stripe_subscription_id?: string | null;
  subscription_status?: DbStatus; current_period_end?: string | null;
}
export interface BillingStore {
  /** 'new' first time, 'retry' if an earlier attempt failed before finishing, 'done' if already applied. */
  begin(eventId: string, type: string): Promise<'new' | 'retry' | 'done'>;
  finish(eventId: string): Promise<void>;
  findAccountByCustomer(customerId: string): Promise<string | null>;
  /** Applies the patch only if no newer Stripe event has been applied to this account. */
  updateAccount(accountId: string, patch: AccountPatch, eventTime: Date): Promise<boolean>;
}

export type Outcome = { status: 'applied' | 'ignored' | 'duplicate'; detail?: string };

function mapStatus(s: Stripe.Subscription.Status): DbStatus {
  switch (s) {
    case 'trialing': case 'active': case 'past_due': case 'canceled': case 'unpaid': case 'incomplete': return s as DbStatus;
    case 'incomplete_expired': return 'canceled';
    default: return 'none'; // 'paused' and anything Stripe adds later
  }
}
const idOf = (x: string | { id: string } | null | undefined) => (typeof x === 'string' ? x : x?.id ?? null);

export async function handleStripeEvent(event: Stripe.Event, store: BillingStore, prices: PriceMap): Promise<Outcome> {
  const seen = await store.begin(event.id, event.type);
  if (seen === 'done') return { status: 'duplicate' };
  const at = new Date(event.created * 1000);
  let out: Outcome;

  switch (event.type) {
    case 'checkout.session.completed': {
      const s = event.data.object as Stripe.Checkout.Session;
      const accountId = s.client_reference_id;
      if (s.mode !== 'subscription' || !accountId) { out = { status: 'ignored', detail: 'not a subscription checkout for an account' }; break; }
      // The plan comes from the subscription events (price id is authoritative); here we only link the ids.
      const ok = await store.updateAccount(accountId, { stripe_customer_id: idOf(s.customer), stripe_subscription_id: idOf(s.subscription) }, at);
      out = { status: ok ? 'applied' : 'ignored' };
      break;
    }
    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription;
      const accountId = (await store.findAccountByCustomer(idOf(sub.customer)!)) ?? (sub.metadata?.account_id || null);
      const item = sub.items.data[0];
      const price = item ? prices[item.price.id] : undefined;
      if (!accountId) { out = { status: 'ignored', detail: 'no account for customer' }; break; }
      if (!price) { out = { status: 'ignored', detail: `unknown price ${item?.price.id}` }; break; }
      const periodEnd = (item as unknown as { current_period_end?: number }).current_period_end ?? (sub as unknown as { current_period_end?: number }).current_period_end;
      const status = mapStatus(sub.status);
      const ok = await store.updateAccount(accountId, {
        // unpaid or canceled subscriptions fall back to the Free limits
        plan: status === 'canceled' || status === 'unpaid' ? 'free' : price.plan,
        billing_period: price.period, seats: Math.max(1, item.quantity ?? 1),
        stripe_customer_id: idOf(sub.customer), stripe_subscription_id: sub.id,
        subscription_status: status, current_period_end: periodEnd ? new Date(periodEnd * 1000).toISOString() : null,
      }, at);
      out = { status: ok ? 'applied' : 'ignored', detail: ok ? undefined : 'older than the last applied event' };
      break;
    }
    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      const accountId = await store.findAccountByCustomer(idOf(sub.customer)!);
      if (!accountId) { out = { status: 'ignored', detail: 'no account for customer' }; break; }
      const ok = await store.updateAccount(accountId, { plan: 'free', subscription_status: 'canceled', stripe_subscription_id: null, current_period_end: null }, at);
      out = { status: ok ? 'applied' : 'ignored' };
      break;
    }
    case 'invoice.payment_failed': {
      const inv = event.data.object as Stripe.Invoice;
      const accountId = await store.findAccountByCustomer(idOf(inv.customer)!);
      if (!accountId) { out = { status: 'ignored', detail: 'no account for customer' }; break; }
      const ok = await store.updateAccount(accountId, { subscription_status: 'past_due' }, at);
      out = { status: ok ? 'applied' : 'ignored' };
      break;
    }
    default:
      out = { status: 'ignored', detail: `unhandled type ${event.type}` };
  }
  await store.finish(event.id); // only reached if nothing threw, so a failed event is retried by Stripe
  return out;
}
