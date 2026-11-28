'use client';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { OfficeAuth } from '@/components/OfficeAuth';
import { OFFICE, useOfficeStatus } from '@/lib/store';
import { authIsLive, requestPasswordReset, signInGoogle, signInPassword, signUpPassword } from '@/lib/auth-client';

type Errs = Partial<Record<'name' | 'email' | 'password' | 'form', string>>;

export default function Login() {
  if (OFFICE) return <OfficeLogin />;
  return <DemoLogin />;
}
function OfficeLogin() {
  const router = useRouter();
  const st = useOfficeStatus();
  useEffect(() => { if (st.phase === 'ready') router.replace('/'); }, [st.phase, router]);
  return <OfficeAuth />;
}

function DemoLogin() {
  const router = useRouter();
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  useEffect(() => { if (new URLSearchParams(window.location.search).get('mode') === 'up') setMode('up'); }, []);
  const [note, setNote] = useState('');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [errs, setErrs] = useState<Errs>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault(); setErrs({}); setNote(''); setBusy(true);
    const r = mode === 'reset' ? await requestPasswordReset(email) : mode === 'in' ? await signInPassword(email, pw) : await signUpPassword(name, email, pw);
    setBusy(false);
    if (!r.ok) { setErrs({ [r.field]: r.error }); return; }
    if (r.message) { setNote(r.message); return; }
    const next = new URLSearchParams(window.location.search).get('next');
    router.push(mode === 'up' ? '/onboarding' : next && /^\/(?!\/)[\w\-./?=&%]*$/.test(next) ? next : '/');
    router.refresh();
  };
  const err = (k: keyof Errs) => errs[k] && <div id={`e-${k}`} className="help err" role="alert">{errs[k]}</div>;

  return (
    <main className="authwrap">
      <div className="authcard card">
        <div className="brand" style={{ padding: 0, marginBottom: 'var(--space-6)' }}><span className="mark"><i /></span>Weekly Horse</div>
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl-size)', lineHeight: 'var(--text-xl-line)', letterSpacing: '-.02em' }}>{mode === 'in' ? 'Sign in' : mode === 'up' ? 'Start your workspace' : 'Reset your password'}</h1>
        <p className="sub">{mode === 'in' ? 'Pick up where you left off.' : mode === 'up' ? 'Free to begin. No card needed.' : 'Enter your email and we\u2019ll send a link.'}</p>
        <form onSubmit={submit} noValidate style={{ display: 'grid', gap: 'var(--space-5)', marginTop: 'var(--space-6)' }}>
          {mode === 'up' && (
            <div className="field"><label htmlFor="n">Your name</label>
              <input id="n" className={`inp${errs.name ? ' err' : ''}`} autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={!!errs.name} aria-describedby={errs.name ? 'e-name' : undefined} />{err('name')}</div>
          )}
          <div className="field"><label htmlFor="e">Email</label>
            <input id="e" className={`inp${errs.email ? ' err' : ''}`} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!errs.email} aria-describedby={errs.email ? 'e-email' : undefined} />{err('email')}</div>
          {mode !== 'reset' && <div className="field"><label htmlFor="p">Password</label>
            <div className="pwrow">
              <input id="p" className={`inp${errs.password ? ' err' : ''}`} type={show ? 'text' : 'password'} autoComplete={mode === 'in' ? 'current-password' : 'new-password'} value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={!!errs.password} aria-describedby={errs.password ? 'e-password' : undefined} />
              <button type="button" className="btn ghost sm" onClick={() => setShow((v) => !v)} aria-pressed={show}>{show ? 'Hide' : 'Show'}</button>
            </div>{err('password')}</div>}
          {err('form')}
          {note && <p className="help" role="status" style={{ color: 'var(--color-accent-text)' }}>{note}</p>}
          <button className="btn primary" type="submit" disabled={busy} style={{ justifyContent: 'center', height: 'var(--layout-row-comfortable)' }}>{busy ? 'One moment…' : mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create account' : 'Send reset link'}</button>
          {mode === 'in' && <button type="button" className="linkbtn" style={{ margin: 0, textAlign: 'center' }} onClick={() => { setMode('reset'); setErrs({}); setNote(''); }}>Forgot your password?</button>}
          {mode !== 'reset' && authIsLive && <button type="button" className="btn" style={{ justifyContent: 'center' }} onClick={async () => { const r = await signInGoogle(); if (!r.ok) setErrs({ form: r.error }); }}>Continue with Google</button>}
        </form>
        <p style={{ textAlign: 'center', margin: 'var(--space-5) 0 0', color: 'var(--color-text-muted)' }}>
          {mode === 'in' ? 'New here? ' : mode === 'up' ? 'Already have an account? ' : 'Remembered it? '}
          <button className="linkbtn" style={{ margin: 0, color: 'var(--color-accent-text)' }} onClick={() => { setMode(mode === 'in' ? 'up' : 'in'); setErrs({}); setNote(''); }}>{mode === 'in' ? 'Create an account' : 'Sign in'}</button>
        </p>
        {!authIsLive && <p className="stubnote" style={{ marginTop: 'var(--space-6)' }}>Demo build: no real passwords are checked. Try <b>jon@studio.example</b> with any 8+ character password, or <Link href="/" style={{ textDecoration: 'underline' }}>skip to the demo workspace</Link>.</p>}
      </div>
    </main>
  );
}
