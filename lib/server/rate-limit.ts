// Fixed-window limiter, kept in memory. Fine for one server process and for tests.
// On a host that runs several instances (Vercel), swap `store` for Upstash Redis or similar:
// the function signature stays the same.
type Hit = { count: number; resetAt: number };
const store = new Map<string, Hit>();

export function rateLimit(key: string, limit: number, windowMs: number, now = Date.now()): { ok: boolean; retryAfter: number } {
  const h = store.get(key);
  if (!h || h.resetAt <= now) { store.set(key, { count: 1, resetAt: now + windowMs }); return { ok: true, retryAfter: 0 }; }
  if (h.count >= limit) return { ok: false, retryAfter: Math.ceil((h.resetAt - now) / 1000) };
  h.count += 1;
  return { ok: true, retryAfter: 0 };
}
export function clientIp(h: Headers): string {
  return h.get('x-forwarded-for')?.split(',')[0]?.trim() || h.get('x-real-ip') || 'unknown';
}
export function resetRateLimits() { store.clear(); }
