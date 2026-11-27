import { NextResponse } from 'next/server';
import { z } from 'zod';
import { adminClient, requireUser } from '@/lib/server/supabase';
import { rateLimit } from '@/lib/server/rate-limit';

export const runtime = 'nodejs';

// Real deletion: the database removes the person's data (refusing if they are the only admin of a team),
// then the sign-in itself is deleted. App stores require this for any app with sign up.
export async function POST(req: Request) {
  const auth = await requireUser();
  if (!auth) return NextResponse.json({ error: 'sign in first' }, { status: 401 });
  if (!rateLimit(`delete:${auth.user.id}`, 3, 3_600_000).ok) return NextResponse.json({ error: 'slow down' }, { status: 429 });
  const body = z.object({ confirmEmail: z.string().email() }).safeParse(await req.json().catch(() => null));
  if (!body.success || body.data.confirmEmail.toLowerCase() !== auth.user.email?.toLowerCase()) {
    return NextResponse.json({ error: 'type your email address to confirm' }, { status: 422 });
  }
  const { error } = await auth.sb.rpc('delete_my_data');
  if (error) {
    if (/sole_admin/.test(error.message)) return NextResponse.json({ error: 'hand over admin rights to someone else before deleting your account' }, { status: 409 });
    console.error('delete_my_data failed', error.code);
    return NextResponse.json({ error: 'could not delete your data' }, { status: 500 });
  }
  const del = await adminClient().auth.admin.deleteUser(auth.user.id);
  if (del.error) { console.error('deleteUser failed', del.error.message); return NextResponse.json({ error: 'data removed, sign-in removal failed; contact support' }, { status: 500 }); }
  await auth.sb.auth.signOut();
  return NextResponse.json({ ok: true });
}
