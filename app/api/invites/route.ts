import { NextResponse } from 'next/server';
import { createHash, randomBytes } from 'node:crypto';
import { requireUser } from '@/lib/server/supabase';
import { inviteBody } from '@/lib/server/schemas';
import { inviteEmail, sendMail } from '@/lib/server/email';
import { rateLimit } from '@/lib/server/rate-limit';
import { serverEnv } from '@/lib/server/env';

export const runtime = 'nodejs';

// Admins invite by email. The database checks the caller is an admin, that guests are on a paid plan and that
// the person is not already here. Only the SHA-256 of the token is stored; the token travels only in the email.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'sign in first' }, { status: 401 });
  if (!rateLimit(`invite:${auth.user.id}`, 20, 3_600_000).ok) return NextResponse.json({ error: 'too many invites this hour' }, { status: 429 });
  const body = inviteBody.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'enter a full email address and a role' }, { status: 422 });
  const { accountId, email, role } = body.data;
  const token = randomBytes(32).toString('base64url');
  const hash = createHash('sha256').update(token).digest('hex');
  const { error } = await auth.sb.rpc('invite_member', { acc: accountId, invitee: email, invite_role: role, token_hash: hash });
  if (error) {
    if (/only admins/.test(error.message)) return NextResponse.json({ error: 'only admins can invite' }, { status: 403 });
    if (/already_member/.test(error.message)) return NextResponse.json({ error: 'that person is already here' }, { status: 409 });
    if (/guest_plan/.test(error.message)) return NextResponse.json({ error: 'guests need a paid plan' }, { status: 402 });
    if (/duplicate key/.test(error.message)) return NextResponse.json({ error: 'that address already has an open invite' }, { status: 409 });
    console.error('invite failed', error.code);
    return NextResponse.json({ error: 'could not create the invite' }, { status: 500 });
  }
  const env = serverEnv();
  const acc = await auth.sb.from('accounts').select('name').eq('id', accountId).single();
  const me = await auth.sb.from('profiles').select('name').eq('id', auth.user.id).single();
  const mail = inviteEmail({ to: email, inviterName: me.data?.name ?? '', accountName: acc.data?.name ?? 'a workspace', role,
    url: `${env.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '')}/invite/${token}` });
  const sent = await sendMail(mail, env);
  if (!sent.ok) console.error('invite email failed', sent.error);           // the invite exists either way; an admin can resend
  return NextResponse.json({ ok: true, emailSent: sent.ok });
}
