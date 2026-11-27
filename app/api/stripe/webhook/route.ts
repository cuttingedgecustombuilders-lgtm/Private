import { NextResponse } from 'next/server';
import { handleStripeEvent, priceMapFromEnv } from '@/lib/server/billing';
import { supabaseBillingStore } from '@/lib/server/billing-store';
import { stripe } from '@/lib/server/stripe';
import { serverEnv } from '@/lib/server/env';

export const runtime = 'nodejs';

// Stripe calls this. The signature is verified against the raw body before anything is trusted.
export async function POST(req: Request) {
  const sig = req.headers.get('stripe-signature');
  if (!sig) return NextResponse.json({ error: 'missing signature' }, { status: 400 });
  const raw = await req.text();                 // must be the untouched body, or the signature will not match
  let event;
  try { event = stripe().webhooks.constructEvent(raw, sig, serverEnv().STRIPE_WEBHOOK_SECRET); }
  catch { return NextResponse.json({ error: 'invalid signature' }, { status: 400 }); }
  try {
    const out = await handleStripeEvent(event, supabaseBillingStore(), priceMapFromEnv(process.env));
    return NextResponse.json({ received: true, ...out });
  } catch (e) {
    console.error('stripe webhook failed', event.id, event.type, e instanceof Error ? e.message : e); // no customer data in logs
    return NextResponse.json({ error: 'handler failed' }, { status: 500 });   // Stripe will retry
  }
}
