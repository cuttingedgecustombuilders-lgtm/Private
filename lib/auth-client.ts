'use client';
import { createBrowserClient } from '@supabase/ssr';
import * as demo from './store';

// Real Supabase auth when the project variables are set, the browser-only demo otherwise.
// The login screen calls only these functions, so it does not care which one is running.
export const authIsLive = !!process.env.NEXT_PUBLIC_SUPABASE_URL;
type AuthResult = { ok: true; message?: string } | { ok: false; field: 'email' | 'password' | 'name' | 'form'; error: string };

let sb: ReturnType<typeof createBrowserClient> | null = null;
const client = () => (sb ??= createBrowserClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!));
const callback = (next = '/') => `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;

// Supabase messages are technical and some reveal whether an address has an account; show our own wording.
function friendly(message: string): { field: 'email' | 'password' | 'form'; error: string } {
  if (/invalid login/i.test(message)) return { field: 'form', error: 'That email and password do not match. Check them, or reset your password.' };
  if (/email not confirmed/i.test(message)) return { field: 'form', error: 'Confirm your email first. We sent you a link when you signed up.' };
  if (/rate limit|too many/i.test(message)) return { field: 'form', error: 'Too many tries. Wait a minute and try again.' };
  if (/password/i.test(message)) return { field: 'password', error: 'Choose a stronger password with at least 8 characters.' };
  return { field: 'form', error: 'Something went wrong. Please try again.' };
}

export async function signInPassword(email: string, password: string): Promise<AuthResult> {
  if (!authIsLive) return demo.signIn(email, password);
  const { error } = await client().auth.signInWithPassword({ email: email.trim(), password });
  return error ? { ok: false, ...friendly(error.message) } : { ok: true };
}
export async function signUpPassword(name: string, email: string, password: string): Promise<AuthResult> {
  if (!authIsLive) return demo.signUp(name, email, password);
  if (!name.trim()) return { ok: false, field: 'name', error: 'Tell us what to call you.' };
  const { data, error } = await client().auth.signUp({ email: email.trim(), password, options: { data: { name: name.trim() }, emailRedirectTo: callback('/onboarding') } });
  if (error) return { ok: false, ...friendly(error.message) };
  // With email confirmation on, there is no session yet: tell the person to check their inbox.
  return data.session ? { ok: true } : { ok: true, message: 'Check your email for a confirmation link to finish signing up.' };
}
export async function signInGoogle(): Promise<AuthResult> {
  if (!authIsLive) return { ok: false, field: 'form', error: 'Google sign-in needs the Supabase project to be connected.' };
  const { error } = await client().auth.signInWithOAuth({ provider: 'google', options: { redirectTo: callback('/') } });
  return error ? { ok: false, ...friendly(error.message) } : { ok: true };
}
export async function requestPasswordReset(email: string): Promise<AuthResult> {
  if (!authIsLive) return { ok: true, message: 'Demo build: no email is sent. In the live app a reset link arrives in your inbox.' };
  await client().auth.resetPasswordForEmail(email.trim(), { redirectTo: callback('/auth/update-password') });
  // Same answer whether or not the address has an account, so this cannot be used to look people up.
  return { ok: true, message: 'If that address has an account, a reset link is on its way.' };
}
export async function updatePassword(password: string): Promise<AuthResult> {
  if (!authIsLive) return { ok: false, field: 'form', error: 'Password reset needs the Supabase project to be connected.' };
  if (password.length < 8) return { ok: false, field: 'password', error: 'Passwords have at least 8 characters.' };
  const { error } = await client().auth.updateUser({ password });
  return error ? { ok: false, ...friendly(error.message) } : { ok: true };
}
// Ends this session on every device.
export async function signOutEverywhere() {
  if (authIsLive) await client().auth.signOut({ scope: 'global' });
}
