'use client';
import Link from 'next/link';
import { useEffect, useState } from 'react';
import { PLAN_INFO, renameWorkspace, resetDemo, updateProfile, useStore } from '@/lib/store';

type Theme = 'system' | 'light' | 'dark';
function applyTheme(t: Theme) {
  const r = document.documentElement;
  if (t === 'system') r.removeAttribute('data-theme'); else r.setAttribute('data-theme', t);
  try { localStorage.setItem('weekly-horse:theme', t); } catch { /* storage unavailable */ }
}

export default function Settings() {
  const s = useStore();
  const me = s.users.find((u) => u.id === s.currentUserId);
  const [name, setName] = useState(me?.name ?? '');
  const [ws, setWs] = useState(s.workspaces[0]?.name ?? '');
  const [theme, setTheme] = useState<Theme>('system');
  const [saved, setSaved] = useState('');
  useEffect(() => { setName(me?.name ?? ''); }, [me?.name]);
  useEffect(() => { try { const t = localStorage.getItem('weekly-horse:theme') as Theme | null; if (t) { setTheme(t); applyTheme(t); } } catch { /* ignore */ } }, []);
  const flash = (m: string) => { setSaved(m); setTimeout(() => setSaved(''), 2500); };
  const role = s.members.find((m) => m.userId === s.currentUserId)?.role;
  const isAdmin = role === 'admin';
  const plan = PLAN_INFO[s.plan];

  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <h1>Settings</h1>
      <p className="sub">Your profile, your workspace and how the app looks.</p>
      <div className="sr-only" role="status" aria-live="polite">{saved}</div>

      <section className="card setcard" aria-labelledby="h-profile">
        <h2 id="h-profile" className="wt">Profile</h2>
        <form onSubmit={async (e) => { e.preventDefault(); await updateProfile(name); flash('Profile saved'); }} className="setrow">
          <div className="field" style={{ flex: 1 }}><label htmlFor="pn">Display name</label><input id="pn" className="inp" value={name} onChange={(e) => setName(e.target.value)} /></div>
          <button className="btn primary" disabled={!name.trim() || name.trim() === me?.name}>Save</button>
        </form>
        <p className="help">Signed in as {s.members.find((m) => m.userId === s.currentUserId)?.email} · {role} · <Link href="/login" style={{ textDecoration: "underline" }}>Switch account</Link></p>
      </section>

      <section className="card setcard" aria-labelledby="h-ws">
        <h2 id="h-ws" className="wt">Workspace</h2>
        {isAdmin ? (
          <form onSubmit={async (e) => { e.preventDefault(); await renameWorkspace(ws); flash('Workspace renamed'); }} className="setrow">
            <div className="field" style={{ flex: 1 }}><label htmlFor="wn">Workspace name</label><input id="wn" className="inp" value={ws} onChange={(e) => setWs(e.target.value)} /></div>
            <button className="btn primary" disabled={!ws.trim() || ws.trim() === s.workspaces[0]?.name}>Save</button>
          </form>
        ) : <p className="help" style={{ marginTop: 0 }}>Only admins can rename the workspace.</p>}
        <p className="help">{s.members.length} {s.members.length === 1 ? 'person' : 'people'} · {s.boards.length} boards · <b>{plan.name}</b> plan</p>
        <Link className="btn" href="/settings/billing" style={{ marginTop: 'var(--space-3)' }}>Plans and billing</Link>
      </section>

      <section className="card setcard" aria-labelledby="h-look">
        <h2 id="h-look" className="wt">Appearance</h2>
        <div role="radiogroup" aria-label="Theme" className="seg">
          {(['system', 'light', 'dark'] as Theme[]).map((t) => (
            <button key={t} role="radio" aria-checked={theme === t} className={theme === t ? 'on' : ''} onClick={() => { setTheme(t); applyTheme(t); }}>{t[0].toUpperCase() + t.slice(1)}</button>
          ))}
        </div>
      </section>

      <section className="card setcard" aria-labelledby="h-demo">
        <h2 id="h-demo" className="wt">Demo data</h2>
        <p className="help" style={{ marginTop: 0 }}>Everything here is stored in your browser. Reset to start over with the sample boards.</p>
        <button className="btn" onClick={async () => { await resetDemo(); flash('Demo data reset'); }}>Reset demo data</button>
      </section>
    </div>
  );
}
