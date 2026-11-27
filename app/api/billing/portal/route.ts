import { NextResponse } from 'next/server';
import { requireUser } from '@/lib/server/supabase';
import { portalBody } from '@/lib/server/schemas';
import { createPortalUrl } from '@/lib/server/stripe';
import { rateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

// Cancel, change card or switch plan: all one click away in Stripe's portal.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'sign in first' }, { status: 401 });
  if (!rateLimit(`portal:${auth.user.id}`, 10, 60_000).ok) return NextResponse.json({ error: 'slow down' }, { status: 429 });
  const body = portalBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'invalid request' }, { status: 422 });
  const role = await auth.sb.from('memberships').select('role').eq('account_id', body.data.accountId).eq('user_id', auth.user.id).maybeSingle();
  if (role.data?.role !== 'admin') return NextResponse.json({ error: 'only admins can manage billing' }, { status: 403 });
  const acc = await auth.sb.from('accounts').select('stripe_customer_id').eq('id', body.data.accountId).single();
  if (!acc.data?.stripe_customer_id) return NextResponse.json({ error: 'no subscription yet' }, { status: 409 });
  return NextResponse.json({ url: await createPortalUrl(acc.data.stripe_customer_id) });
}
