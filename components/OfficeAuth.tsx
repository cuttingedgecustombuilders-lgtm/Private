'use client';
import { useState } from 'react';
import { startOffice, useOfficeStatus } from '@/lib/store';

type Errs = Partial<Record<'name' | 'username' | 'password' | 'workspaceName' | 'form', string>>;

// The sign-in screen for the office server. The very first visit asks for the first admin; after that it is a plain sign-in.
export function OfficeAuth() {
  const st = useOfficeStatus();
  const [name, setName] = useState('');
  const [ws, setWs] = useState('Office');
  const [username, setUsername] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [errs, setErrs] = useState<Errs>({});
  const [busy, setBusy] = useState(false);
  const setup = st.phase === 'setup';

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErrs({}); setBusy(true);
    try {
      const r = await fetch(setup ? '/api/office/setup' : '/api/office/login', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify(setup ? { name, username, password: pw, workspaceName: ws } : { username, password: pw }),
      });
      const j = (await r.json()) as { ok?: boolean; error?: string; field?: keyof Errs };
      if (!r.ok || !j.ok) { setErrs({ [j.field ?? 'form']: j.error ?? 'Something went wrong. Try again.' }); return; }
      await startOffice();
    } catch { setErrs({ form: 'Cannot reach the office server. Check that it is running and you are on the office network.' }); }
    finally { setBusy(false); }
  };
  const err = (k: keyof Errs) => errs[k] && <div id={`e-${k}`} className="help err" role="alert">{errs[k]}</div>;
  const field = (k: keyof Errs, label: string, value: string, set: (v: string) => void, extra: Record<string, unknown> = {}) => (
    <div className="field"><label htmlFor={`o-${k}`}>{label}</label>
      <input id={`o-${k}`} className={`inp${errs[k] ? ' err' : ''}`} value={value} onChange={(e) => set(e.target.value)} aria-invalid={!!errs[k]} aria-describedby={errs[k] ? `e-${k}` : undefined} {...extra} />{err(k)}</div>
  );

  if (st.phase === 'loading') return <main className="authwrap"><p role="status" className="sub">{st.offline ? 'Cannot reach the office server. Trying again…' : 'Loading…'}</p></main>;
  return (
    <main className="authwrap">
      <div className="authcard card">
        <div className="brand" style={{ padding: 0, marginBottom: 'var(--space-6)' }}><span className="mark"><i /></span>Weekly Horse</div>
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl-size)', lineHeight: 'var(--text-xl-line)', letterSpacing: '-.02em' }}>{setup ? 'Set up your office' : 'Sign in'}</h1>
        <p className="sub">{setup ? 'Create the first account. It will be the admin, and can add everyone else.' : st.error || 'Pick up where you left off.'}</p>
        <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 'var(--space-5)', marginTop: 'var(--space-6)' }}>
          {setup && field('workspaceName', 'Office or team name', ws, setWs, { autoComplete: 'organization' })}
          {setup && field('name', 'Your name', name, setName, { autoComplete: 'name' })}
          {field('username', setup ? 'Your sign-in name' : 'Sign-in name', username, setUsername, { autoComplete: 'username', autoCapitalize: 'none', spellCheck: false })}
          <div className="field"><label htmlFor="o-password">Password</label>
            <div className="pwrow">
              <input id="o-password" className={`inp${errs.password ? ' err' : ''}`} type={show ? 'text' : 'password'} autoComplete={setup ? 'new-password' : 'current-password'} value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!errs.password} aria-describedby={errs.password ? 'e-password' : undefined} />
              <button type="button" className="btn ghost sm" onClick={() => setShow((v) => !v)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
            </div>{err('password')}</div>
          {err('form')}
          <button className="btn primary" type="submit" disabled={busy} style={{ justifyContent: 'center', height: 'var(--layout-row-comfortable)' }}>{busy ? 'One moment…' : setup ? 'Create office' : 'Sign in'}</button>
        </form>
        {!setup && <p className="help" style={{ textAlign: 'center', marginTop: 'var(--space-5)' }}>Forgot your password? Ask an admin to reset it.</p>}
      </div>
    </main>
  );
}
