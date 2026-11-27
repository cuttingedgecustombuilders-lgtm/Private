import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { formAnswers, slugSchema } from '@/lib/server/schemas';
import { clientIp, rateLimit } from '@/lib/server/rate-limit';
import { serverEnv } from '@/lib/server/env';

export const runtime = 'nodejs';

// Public: anyone with the link may submit. Protected by input limits, a rate limit and a honeypot field.
// The anon key is used on purpose, so the database function (not this route) decides what is allowed.
export async function POST(req: Request, ctx: { params: Promise<{ slug: string }> }) {
  const { slug } = await ctx.params;
  if (!slugSchema.safeParse(slug).success) return NextResponse.json({ error: 'not found' }, { status: 404 });
  const ip = clientIp(req.headers);
  if (!rateLimit(`form-ip:${ip}`, 10, 60_000).ok || !rateLimit(`form-slug:${slug}`, 120, 60_000).ok) {
    return NextResponse.json({ error: 'too many answers, try again in a minute' }, { status: 429, headers: { 'Retry-After': '60' } });
  }
  const body = formAnswers.safeParse(await req.json().catch(() => null));
  if (!body.success) return NextResponse.json({ error: 'invalid answers' }, { status: 422 });
  if (body.data.website) return NextResponse.json({ ok: true });            // a bot filled the hidden field: pretend it worked, store nothing
  const e = serverEnv();
  const db = createClient(e.NEXT_PUBLIC_SUPABASE_URL, e.NEXT_PUBLIC_SUPABASE_ANON_KEY, { auth: { persistSession: false } });
  const { error } = await db.rpc('submit_form', { slug, answers: body.data.answers });
  if (!error) return NextResponse.json({ ok: true });
  if (/form_closed/.test(error.message)) return NextResponse.json({ error: 'this form is closed' }, { status: 410 });
  if (/required|too long/.test(error.message)) return NextResponse.json({ error: error.message.replace(/^.*?:\s*/, '') }, { status: 422 });
  console.error('form submit failed', slug, error.code);
  return NextResponse.json({ error: 'could not save your answers' }, { status: 500 });
}
