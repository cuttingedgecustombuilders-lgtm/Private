'use client';
import { useState } from 'react';
import { Modal } from './Modal';
import * as store from '@/lib/store';
import type { Role, State } from '@/lib/types';

const ROLES: { id: Role; label: string; hint: string }[] = [
  { id: 'admin', label: 'Admin', hint: 'Manage people and billing' },
  { id: 'member', label: 'Member', hint: 'Edit boards' },
  { id: 'viewer', label: 'Viewer', hint: 'Read only' },
  { id: 'guest', label: 'Guest', hint: 'Only boards shared with them' },
];

export function SharePanel({ s, onClose }: { s: State; onClose: () => void }) {
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<Role>('member');
  const [error, setError] = useState('');
  const [sent, setSent] = useState('');
  const me = s.members.find((m) => m.userId === s.currentUserId);
  const isAdmin = me?.role === 'admin';
  const admins = s.members.filter((m) => m.role === 'admin').length;
  const guestsLocked = s.plan === 'free';

  const invite = async (e: React.FormEvent) => {
    e.preventDefault(); setError(''); setSent('');
    const r = await store.inviteMember(email, role);
    if (!r.ok) { setError(r.error); return; }
    setSent(`Invite sent to ${email.trim()}.`); setEmail('');
  };

  return (
    <Modal title="Share this workspace" onClose={onClose}>
      {isAdmin ? (
        <form onSubmit={invite} noValidate>
          <div className="field">
            <label htmlFor="inv">Invite by email</label>
            <div className="invrow">
              <input id="inv" data-autofocus className={`inp${error ? ' err' : ''}`} type="email" placeholder="name@company.com" value={email}
                aria-invalid={!!error} aria-describedby="inv-help" onChange={(e) => { setEmail(e.target.value); setError(''); }} />
              <label className="sr-only" htmlFor="inv-role">Role</label>
              <select id="inv-role" className="inp sel" value={role} onChange={(e) => setRole(e.target.value as Role)}>
                {ROLES.map((r) => <option key={r.id} value={r.id} disabled={r.id === 'guest' && guestsLocked}>{r.label}{r.id === 'guest' && guestsLocked ? ' (paid plans)' : ''}</option>)}
              </select>
              <button className="btn primary" type="submit">Invite</button>
            </div>
            <div id="inv-help" className={`help${error ? ' err' : ''}`} role={error ? 'alert' : 'status'}>
              {error || sent || (guestsLocked ? 'Guests are available on paid plans.' : 'They will get an email with a link to join.')}
            </div>
          </div>
        </form>
      ) : (
        <p className="stubnote" style={{ marginTop: 0 }}>Only admins can invite or change roles. You can see who is here.</p>
      )}
      <h3 className="h3">People ({s.members.length})</h3>
      <ul className="people">
        {s.members.map((m) => {
          const u = s.users.find((x) => x.id === m.userId);
          const last = m.role === 'admin' && admins === 1;
          return (
            <li key={m.id} className="person">
              <span className={`av tone-${u?.tone ?? 'slate'}`} style={{ marginLeft: 0, width: 32, height: 32 }}>{u?.initials ?? '@'}</span>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div>{u?.name ?? m.email} {m.userId === s.currentUserId && <span className="you">you</span>}{m.pending && <span className="pendingtag">Invite pending</span>}</div>
                <small style={{ color: 'var(--color-text-subtle)' }}>{m.email}</small>
              </div>
              <label className="sr-only" htmlFor={`r-${m.id}`}>Role for {u?.name ?? m.email}</label>
              <select id={`r-${m.id}`} className="inp sel" style={{ width: 'auto' }} value={m.role} disabled={!isAdmin || last} title={last ? 'A workspace needs at least one admin' : undefined}
                onChange={(e) => store.setMemberRole(m.id, e.target.value as Role)}>
                {ROLES.map((r) => <option key={r.id} value={r.id} disabled={r.id === 'guest' && guestsLocked}>{r.label}</option>)}
              </select>
              {isAdmin && !last && m.userId !== s.currentUserId && <button className="linkbtn" style={{ marginLeft: 0 }} onClick={() => store.removeMember(m.id)} aria-label={`Remove ${u?.name ?? m.email}`}>Remove</button>}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
