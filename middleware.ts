import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';

// Keeps the Supabase session fresh and sends signed-out visitors to /login.
// With no Supabase variables set (demo mode) it does nothing, so the browser-only demo keeps working.
const PUBLIC = [/^\/welcome/, /^\/pricing/, /^\/login/, /^\/auth\//, /^\/forms\//, /^\/invite\//, /^\/api\/stripe\/webhook$/, /^\/api\/forms\//, /^\/_next\//, /^\/favicon/];

export async function middleware(req: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return NextResponse.next();
  let res = NextResponse.next({ request: req });
  const sb = createServerClient(url, key, {
    cookies: {
      getAll: () => req.cookies.getAll(),
      setAll: (list) => {
        list.forEach(({ name, value }) => req.cookies.set(name, value));
        res = NextResponse.next({ request: req });
        list.forEach(({ name, value, options }) => res.cookies.set(name, value, options));
      },
    },
  });
  const { data } = await sb.auth.getUser();          // verified with Supabase, not just read from the cookie
  if (!data.user && req.nextUrl.pathname === '/') {
    const to = req.nextUrl.clone(); to.pathname = '/welcome'; to.search = '';
    return NextResponse.redirect(to);
  }
  if (!data.user && !PUBLIC.some((r) => r.test(req.nextUrl.pathname))) {
    const to = req.nextUrl.clone(); to.pathname = '/login'; to.search = `?next=${encodeURIComponent(req.nextUrl.pathname)}`;
    return NextResponse.redirect(to);
  }
  return res;
}
export const config = { matcher: ['/((?!_next/static|_next/image|favicon.ico).*)'] };
