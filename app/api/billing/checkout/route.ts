import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/supabase';
import { checkoutBody } from '@/lib/server/schemas';
import { createCheckoutUrl } from '@/lib/server/stripe';
import { rateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'sign in first' }, { status: 401 });
  if (!rateLimit(`checkout:${auth.user.id}`, 10, 60_000).ok) return NextResponse.json({ error: 'slow down' }, { status: 429 });
  const body = checkoutBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'invalid request' }, { status: 422 });
  const { accountId, plan, period, seats } = body.data;
  const { sb, user } = auth;
  const role = await sb.from('memberships').select('role').eq('account_id', accountId).eq('user_id', user.id).maybeSingle();
  if (role.data?.role !== 'admin') return NextResponse.json({ error: 'only admins can change the plan' }, { status: 403 });
  // viewers and guests do not take a seat
  const people = await sb.from('memberships').select('id', { count: 'exact', head: true }).eq('account_id', accountId).in('role', ['admin', 'member']);
  if ((people.count ?? 0) > seats) return NextResponse.json({ error: `you need at least ${people.count} seats for the people who edit` }, { status: 422 });
  const acc = await sb.from('accounts').select('stripe_customer_id').eq('id', accountId).single();
  const url = await createCheckoutUrl({ accountId, email: user.email!, plan, period, seats, customerId: acc.data?.stripe_customer_id ?? null });
  return NextResponse.json({ url });
}
