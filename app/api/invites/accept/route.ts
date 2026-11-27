import { NextResponse } from 'next/server';
import { createHash } from 'node:crypto';
import { z } from 'zod';
import { requireUser } from '@/lib/server/supabase';
import { rateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'sign in first' }, { status: 401 });
  if (!rateLimit(`accept:${auth.user.id}`, 10, 60_000).ok) return NextResponse.json({ error: 'slow down' }, { status: 429 });
  const body = z.object({ token: z.string().min(20).max(100) }).safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'invalid invite' }, { status: 422 });
  const hash = createHash('sha256').update(body.data.token).digest('hex');
  const { error } = await auth.sb.rpc('accept_invite', { token_hash_in: hash });
  if (error) {
    if (/invite_wrong_user/.test(error.message)) return NextResponse.json({ error: 'this invite was sent to a different email address' }, { status: 403 });
    return NextResponse.json({ error: 'this invite is invalid or has expired' }, { status: 410 });
  }
  return NextResponse.json({ ok: true });
}
