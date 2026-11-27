import { NextResponse } from 'next/server';
import { userClient } from '@/lib/server/supabase';
import { safePath } from '@/lib/server/safe-path';

// Landing point for email confirmation, magic links and Google sign-in.
// `next` may only be a path on this site, so the link cannot be used to bounce people to another domain.

export async function GET(req: Request) {
  const url = new URL(req.url);
  const code = url.searchParams.get('code');
  const next = safePath(url.searchParams.get('next'));
  if (code) {
    const sb = await userClient();
    const { error } = await sb.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(new URL(next, url.origin));
  }
  return NextResponse.redirect(new URL('/login?error=link', url.origin));
}
