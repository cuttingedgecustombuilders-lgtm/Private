import 'server-only';
import { cookies } from 'next/headers';
import { officeDb } from './db';
import { actorFor, type Actor } from './auth';

export const COOKIE = 'wh_session';
export const isOffice = () => process.env.WH_MODE === 'office';
export const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } });

// A browser on another site cannot make your browser change data: the request must come from this site.
export function sameOrigin(req: Request): boolean {
  const o = req.headers.get('origin');
  if (!o) return true;                                  // not a browser cross-site request (curl, tests)
  try { return new URL(o).host === req.headers.get('host'); } catch { return false; }
}
export async function currentActor(): Promise<Actor | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  return actorFor(officeDb(), token);
}
export async function sessionToken() { return (await cookies()).get(COOKIE)?.value; }
