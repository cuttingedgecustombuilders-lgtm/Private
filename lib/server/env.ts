import { z } from 'zod';

// Every environment variable the server reads, checked once with a readable error.
// Demo mode (no Supabase variables) keeps the app running on the browser-only data layer.
const schema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(20),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(20),          // server only, never sent to the browser
  NEXT_PUBLIC_SITE_URL: z.string().url(),
  STRIPE_SECRET_KEY: z.string().startsWith('sk_'),
  STRIPE_WEBHOOK_SECRET: z.string().startsWith('whsec_'),
  STRIPE_PRICE_BASIC_ANNUAL: z.string().startsWith('price_'),
  STRIPE_PRICE_BASIC_MONTHLY: z.string().startsWith('price_'),
  STRIPE_PRICE_STANDARD_ANNUAL: z.string().startsWith('price_'),
  STRIPE_PRICE_STANDARD_MONTHLY: z.string().startsWith('price_'),
  STRIPE_PRICE_PRO_ANNUAL: z.string().startsWith('price_').optional(),     // Studio is not on sale at launch
  STRIPE_PRICE_PRO_MONTHLY: z.string().startsWith('price_').optional(),
  RESEND_API_KEY: z.string().startsWith('re_'),
  EMAIL_FROM: z.string().min(5),                           // e.g. "Weekly Horse <hello@yourdomain.com>"
});
export type ServerEnv = z.infer<typeof schema>;

export function isDemoMode(): boolean {
  return !process.env.NEXT_PUBLIC_SUPABASE_URL;
}

let cached: ServerEnv | null = null;
export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const r = schema.safeParse(process.env);
  if (!r.success) {
    const missing = r.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('\n  ');
    throw new Error(`Missing or invalid environment variables:\n  ${missing}\nCopy .env.example to .env.local and fill it in.`);
  }
  cached = r.data;
  return cached;
}
