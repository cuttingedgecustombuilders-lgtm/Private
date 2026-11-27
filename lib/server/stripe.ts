import 'server-only';
import Stripe from 'stripe';
import { serverEnv } from './env';
import { priceIdFor } from './billing';
import type { PaidPlan, Period } from '../plans';

let client: Stripe | null = null;
export function stripe(): Stripe {
  return (client ??= new Stripe(serverEnv().STRIPE_SECRET_KEY));
}

// Stripe Checkout hosts the card form; we never see or store card details.
export async function createCheckoutUrl(a: { accountId: string; email: string; plan: PaidPlan; period: Period; seats: number; customerId: string | null }) {
  const env = serverEnv();
  const site = env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const session = await stripe().checkout.sessions.create({
    mode: 'subscription',
    client_reference_id: a.accountId,
    ...(a.customerId ? { customer: a.customerId } : { customer_email: a.email }),
    line_items: [{ price: priceIdFor(a.plan, a.period, process.env), quantity: a.seats }],
    subscription_data: { metadata: { account_id: a.accountId } },
    allow_promotion_codes: true,
    success_url: `${site}/settings/billing?checkout=success`,
    cancel_url: `${site}/settings/billing?checkout=cancelled`,
  });
  if (!session.url) throw new Error('Stripe did not return a checkout URL');
  return session.url;
}

// Changing card, switching plan and cancelling all happen in Stripe's portal: one click, no hunting.
export async function createPortalUrl(customerId: string) {
  const site = serverEnv().NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const s = await stripe().billingPortal.sessions.create({ customer: customerId, return_url: `${site}/settings/billing` });
  return s.url;
}
