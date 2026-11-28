'use client';
import { useState } from 'react';
import { refreshOffice, useStore } from '@/lib/store';
import type { Role } from '@/lib/types';
import * as store from '@/lib/store';

const ROLE_HELP: Record<Role, string> = { admin: 'Everything, including people', member: 'Add and change work', viewer: 'Read only', guest: 'Read only' };
async function post(path: string, body: object) {
  const r = await fetch(path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
  return (await r.json()) as { ok?: boolean; error?: string; field?: string };
}

// Admins add people, change roles, reset passwords and remove people. Everyone can change their own password.
export function OfficePeople() {
  const s = useStore();
  const me = s.members.find((m) => m.userId === s.currentUserId);
  const admin = me?.role === 'admin';
  const [f, setF] = useState({ name: '', username: '', password: '', role: 'member' as Role });
  const [err, setErr] = useState('');
  const [note, setNote] = useState('');
  const [reset, setReset] = useState<{ id: string; pw: string } | null>(null);
  const [cur, setCur] = useState(''); const [next, setNext] = useState(''); const [pwErr, setPwErr] = useState(''); const [pwOk, setPwOk] = useState('');
  const flash = (m: string) => { setNote(m); setTimeout(() => setNote(''), 3000); };

  return (
    <>
      <div className="sr-only" role="status" aria-live="polite">{note}</div>
      <section className="card setcard" aria-labelledby="h-people">
        <h2 id="h-people" className="wt">People</h2>
        <ul className="plist">
          {s.members.map((m) => {
            const u = s.users.find((x) => x.id === m.userId);
            return (
              <li key={m.id} className="prow">
                <span className={`av tone-${u?.tone ?? 'slate'}`} style={{ marginLeft: 0 }} aria-hidden="true">{u?.initials}</span>
                <span style={{ flex: 1, minWidth: 0 }}><b>{u?.name}</b><br /><span className="help" style={{ margin: 0 }}>{m.email}</span></span>
                {admin ? (
                  <>
                    <label className="sr-only" htmlFor={`r-${m.id}`}>Role for {u?.name}</label>
                    <select id={`r-${m.id}`} className="inp sel" value={m.role} disabled={m.userId === s.currentUserId}
                      onChange={async (e) => { await store.setMemberRole(m.id, e.target.value as Role); flash(`${u?.name} is now ${e.target.value}`); }}>
                      {(['admin', 'member', 'viewer'] as Role[]).map((r) => <option key={r} value={r}>{r[0]!.toUpperCase() + r.slice(1)} · {ROLE_HELP[r]}</option>)}
                    </select>
                    <button className="btn sm" onClick={() => setReset({ id: m.userId!, pw: '' })} aria-label={`Reset password for ${u?.name}`}>Reset password</button>
                    {m.userId !== s.currentUserId && <button className="btn sm" aria-label={`Remove ${u?.name}`} onClick={async () => {
                      if (!confirm(`Remove ${u?.name}? They will be signed out and cannot sign in again. Their past updates stay.`)) return;
                      const r = await post('/api/office/people', { op: 'remove', userId: m.userId }); if (!r.ok) setErr(r.error ?? 'Could not remove.'); else { setErr(''); await refreshOffice(); flash(`${u?.name} was removed`); }
                    }}>Remove</button>}
                  </>
                ) : <span className="help" style={{ margin: 0 }}>{m.role}</span>}
              </li>
            );
          })}
        </ul>
        {reset && (
          <form className="setrow" onSubmit={async (e) => { e.preventDefault(); const r = await post('/api/office/people', { op: 'reset', userId: reset.id, password: reset.pw }); if (!r.ok) { setErr(r.error ?? 'Could not reset.'); return; } setErr(''); setReset(null); flash('Password changed. They have been signed out.'); }}>
            <div className="field" style={{ flex: 1 }}><label htmlFor="rp">New password for {s.users.find((u) => u.id === reset.id)?.name}</label><input id="rp" className="inp" type="text" autoComplete="off" value={reset.pw} onChange={(e) => setReset({ ...reset, pw: e.target.value })} /></div>
            <button className="btn primary" disabled={reset.pw.length < 8}>Set password</button><button type="button" className="btn" onClick={() => setReset(null)}>Cancel</button>
          </form>
        )}
        {err && <div className="help err" role="alert">{err}</div>}
        {admin && (
          <form onSubmit={async (e) => {
            e.preventDefault();
            const r = await post('/api/office/people', { op: 'add', ...f });
            if (!r.ok) { setErr(r.error ?? 'Could not add.'); return; }
            setErr(''); setF({ name: '', username: '', password: '', role: 'member' }); await refreshOffice(); flash(`${f.name} was added`);
          }} style={{ display: 'grid', gap: 'var(--space-4)', marginTop: 'var(--space-5)' }} aria-label="Add a person">
            <h3 style={{ margin: 0, fontSize: 'var(--text-md-size)' }}>Add a person</h3>
            <div className="field"><label htmlFor="np-name">Name</label><input id="np-name" className="inp" value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></div>
            <div className="field"><label htmlFor="np-user">Sign-in name</label><input id="np-user" className="inp" autoCapitalize="none" spellCheck={false} value={f.username} onChange={(e) => setF({ ...f, username: e.target.value })} /></div>
            <div className="field"><label htmlFor="np-pw">First password</label><input id="np-pw" className="inp" type="text" autoComplete="off" value={f.password} onChange={(e) => setF({ ...f, password: e.target.value })} /><div className="help">At least 8 characters. Give it to them in person; they can change it after signing in.</div></div>
            <div className="field"><label htmlFor="np-role">Role</label>
              <select id="np-role" className="inp sel" value={f.role} onChange={(e) => setF({ ...f, role: e.target.value as Role })}>{(['admin', 'member', 'viewer'] as Role[]).map((r) => <option key={r} value={r}>{r[0]!.toUpperCase() + r.slice(1)} · {ROLE_HELP[r]}</option>)}</select></div>
            <button className="btn primary" disabled={!f.name.trim() || !f.username.trim() || f.password.length < 8}>Add person</button>
          </form>
        )}
      </section>
      <section className="card setcard" aria-labelledby="h-pw">
        <h2 id="h-pw" className="wt">Your password</h2>
        <form onSubmit={async (e) => { e.preventDefault(); const r = await post('/api/office/password', { current: cur, next }); if (!r.ok) { setPwErr(r.error ?? 'Could not change it.'); setPwOk(''); return; } setPwErr(''); setPwOk('Password changed.'); setCur(''); setNext(''); }} style={{ display: 'grid', gap: 'var(--space-4)' }}>
          <div className="field"><label htmlFor="pw-cur">Current password</label><input id="pw-cur" className="inp" type="password" autoComplete="current-password" value={cur} onChange={(e) => setCur(e.target.value)} /></div>
          <div className="field"><label htmlFor="pw-new">New password</label><input id="pw-new" className="inp" type="password" autoComplete="new-password" value={next} onChange={(e) => setNext(e.target.value)} /></div>
          {pwErr && <div className="help err" role="alert">{pwErr}</div>}{pwOk && <div className="help" role="status">{pwOk}</div>}
          <button className="btn primary" disabled={!cur || next.length < 8}>Change password</button>
        </form>
      </section>
    </>
  );
}
