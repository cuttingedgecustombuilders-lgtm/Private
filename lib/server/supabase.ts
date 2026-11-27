import 'server-only';
import { createServerClient } from '@supabase/ssr';
import { createClient } from '@supabase/supabase-js';
import { cookies } from 'next/headers';
import { serverEnv } from './env';

// Acts as the signed-in person: every query is filtered by row level security.
export async function userClient() {
  const e = serverEnv();
  const jar = await cookies();
  return createServerClient(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_ANON_KEY, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (list) => { try { list.forEach(({ name, value, options }) => jar.set(name, value, options)); } catch { /* called from a server component: middleware refreshes the session */ } },
    },
  });
}

// Bypasses row level security. Only for webhooks and jobs, never for anything a user triggers directly.
export function adminClient() {
  const e = serverEnv();
  return createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.SUPABASE_SERVICE_ROLE_KEY, { auth: { persistSession: false, autoRefreshToken: false } });
}

// Verifies the session token with Supabase (getUser), instead of trusting a cookie's contents.
export async function requireUser() {
  const sb = await userClient();
  const { data, error } = await sb.auth.getUser();
  if (error || !data.user) return null;
  return { sb, user: data.user };
}
