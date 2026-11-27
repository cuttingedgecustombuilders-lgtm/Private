'use client';
import { use, useState } from 'react';
import Link from 'next/link';

export default function AcceptInvite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = use(params);
  const [state, setState] = useState<'idle' | 'busy' | 'done' | 'error'>('idle');
  const [msg, setMsg] = useState('');
  const accept = async () => {
    setState('busy');
    const r = await fetch('/api/invites/accept', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
    const j = await r.json().catch(() => ({}));
    if (r.ok) setState('done');
    else if (r.status === 401) { window.location.href = `/login?next=${encodeURIComponent(`/invite/${token}`)}`; }
    else { setMsg(j.error ?? 'Something went wrong.'); setState('error'); }
  };
  return (
    <main className="authwrap"><div className="authcard card">
      <div className="brand" style={{ padding: 0, marginBottom: 'var(--space-5)' }}><span className="mark"><i /></span>Weekly Horse</div>
      {state === 'done' ? (<><h1 className="ob">You&apos;re in</h1><p className="sub">The workspace is ready for you.</p><Link className="btn primary" href="/">Open Weekly Horse</Link></>) : (
        <>
          <h1 className="ob">Join the workspace</h1>
          <p className="sub">Sign in with the email address this invite was sent to, then accept.</p>
          {state === 'error' && <p className="help err" role="alert">{msg}</p>}
          <button className="btn primary" disabled={state === 'busy'} onClick={accept} style={{ marginTop: 'var(--space-5)' }}>{state === 'busy' ? 'Joining…' : 'Accept the invite'}</button>
        </>
      )}
    </div></main>
  );
}
