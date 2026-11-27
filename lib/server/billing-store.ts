import 'server-only';
import { adminClient } from './supabase';
import type { AccountPatch, BillingStore } from './billing';

// BillingStore backed by the Supabase database, using the service role (webhooks have no user).
export function supabaseBillingStore(): BillingStore {
  const db = adminClient();
  return {
    async begin(id, type) {
      const ins = await db.from('stripe_events').insert({ id, type });
      if (!ins.error) return 'new';
      if (ins.error.code !== '23505') throw ins.error;                    // anything but "already exists" is a real failure
      const row = await db.from('stripe_events').select('processed_at').eq('id', id).single();
      if (row.error) throw row.error;
      return row.data.processed_at ? 'done' : 'retry';
    },
    async finish(id) {
      const r = await db.from('stripe_events').update({ processed_at: new Date().toISOString() }).eq('id', id);
      if (r.error) throw r.error;
    },
    async findAccountByCustomer(customerId) {
      const r = await db.from('accounts').select('id').eq('stripe_customer_id', customerId).maybeSingle();
      if (r.error) throw r.error;
      return r.data?.id ?? null;
    },
    async updateAccount(accountId, patch: AccountPatch, eventTime) {
      const t = eventTime.toISOString();
      // the filter makes an older, late-arriving event a no-op instead of overwriting newer state
      const r = await db.from('accounts').update({ ...patch, billing_event_at: t }).eq('id', accountId).or(`billing_event_at.is.null,billing_event_at.lte.${t}`).select('id');
      if (r.error) throw r.error;
      return (r.data?.length ?? 0) > 0;
    },
  };
}
