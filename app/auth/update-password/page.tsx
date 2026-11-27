'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { updatePassword } from '@/lib/auth-client';

export default function UpdatePassword() {
  const router = useRouter();
  const [pw, setPw] = useState('');
  const [err, setErr] = useState('');
  return (
    <main className="authwrap">
      <form className="authcard card" noValidate onSubmit={async (e) => { e.preventDefault(); const r = await updatePassword(pw); if (!r.ok) setErr(r.error); else router.push('/'); }}>
        <h1 className="ob">Choose a new password</h1>
        <p className="sub">Use at least 8 characters.</p>
        <div className="field" style={{ marginTop: 'var(--space-6)' }}>
          <label htmlFor="np">New password</label>
          <input id="np" className={`inp${err ? ' err' : ''}`} type="password" autoComplete="new-password" value={pw} onChange={(e) => { setPw(e.target.value); setErr(''); }} aria-invalid={!!err} />
          {err && <div className="help err" role="alert">{err}</div>}
        </div>
        <button className="btn primary" type="submit" style={{ marginTop: 'var(--space-5)' }}>Save password</button>
      </form>
    </main>
  );
}
