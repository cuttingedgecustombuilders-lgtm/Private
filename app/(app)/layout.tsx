import { Sidebar } from '@/components/Sidebar';
import { isDemoMode } from '@/lib/server/env';
import { requireUser } from '@/lib/server/supabase';

// First visit after signing up: give the person an account, make them its admin and add a workspace.
// In demo mode there is no database, so this does nothing.
async function ensureAccount() {
  if (isDemoMode()) return;
  const auth = await requireUser();
  if (!auth) return;
  const mine = await auth.sb.from('memberships').select('id', { count: 'exact', head: true });
  if ((mine.count ?? 0) === 0) {
    const name = (auth.user.user_metadata?.name as string | undefined)?.trim() || auth.user.email?.split('@')[0] || 'My';
    await auth.sb.rpc('create_account', { account_name: `${name}'s workspace`, workspace_name: 'Studio' });
  }
}

// Per-person work: never prerender or cache this layout.
export const dynamic = 'force-dynamic';

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await ensureAccount();
  return (
    <div className="app">
      <Sidebar />
      <div className="main">{children}</div>
    </div>
  );
}
