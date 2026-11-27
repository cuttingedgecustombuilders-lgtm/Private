'use client';
import Link from 'next/link';
import { resetDemo } from '@/lib/store';
import { Stub } from '@/components/Stub';
export default function Settings() {
  return (
    <Stub id="S17" title="Settings" note="Profile, members and billing.">
      <p style={{ marginTop: 'var(--space-6)', display: 'flex', gap: 'var(--space-4)' }}>
        <Link className="btn" href="/settings/billing">Plans and billing</Link>
        <button className="btn" onClick={() => resetDemo()}>Reset demo data</button>
      </p>
    </Stub>
  );
}
