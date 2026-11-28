'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from './Icon';
import { WorkspaceSwitcher } from './WorkspaceSwitcher';
import { OPEN_SEARCH } from './SearchPalette';
import { useStore, createBoard, switchUser, OFFICE, officeSignOut } from '@/lib/store';

export function Sidebar({ open = false }: { open?: boolean }) {
  const s = useStore();
  const path = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');
  const unread = s.notifications.filter((n) => n.userId === s.currentUserId && !n.readAt).length;
  const cur = (href: string) => (path === href ? 'page' : undefined);
  return (
    <aside id="sidebar" className={`side${open ? ' open' : ''}`} aria-label="Workspace">
      <Link href="/" className="brand"><span className="mark"><i /></span>Weekly Horse</Link>
      <button className="searchbtn" onClick={() => window.dispatchEvent(new Event(OPEN_SEARCH))} aria-haspopup="dialog"><Icon name="search" /> Search <kbd>⌘K</kbd></button>
      <nav aria-label="Main">
        <Link href="/" className="nav" aria-current={cur('/')}><Icon name="home" /> Home</Link>
        <Link href="/inbox" className="nav" aria-current={cur('/inbox')}><Icon name="bell" /> Inbox{unread > 0 && <span className="badge" aria-label={`${unread} unread`}>{unread}</span>}</Link>
        <div className="sec">
          <WorkspaceSwitcher s={s} />
          <button className="btn ghost sm" aria-label="New board" onClick={() => setAdding((a) => !a)}><Icon name="plus" /></button>
        </div>
        {adding && (
          <form style={{ padding: '0 var(--space-3) var(--space-3)' }} onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const r = await createBoard(name.trim());
            if (!r.ok) { setErr(r.error); return; }
            setName(''); setErr(''); setAdding(false); router.push(`/boards/${r.board.id}`);
          }}>
            <label className="sr-only" htmlFor="nb">Board name</label>
            <input id="nb" className="inp" autoFocus placeholder="Board name" value={name} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setAdding(false); }} />
            {err && <p className="help err" role="alert">{err}{!OFFICE && <> <Link href="/settings/billing">See plans</Link></>}</p>}
          </form>
        )}
        {s.boards.filter((b) => b.workspaceId === s.currentWorkspaceId).map((b) => (
          <Link key={b.id} href={`/boards/${b.id}`} className={`nav tone-${b.tone}`} aria-current={cur(`/boards/${b.id}`)}>
            <span className="dot" /> {b.name}
          </Link>
        ))}
        <div className="sec"><span>Dashboards</span></div>
        <Link href="/dashboards/weekly" className="nav" aria-current={cur('/dashboards/weekly')}><Icon name="chart" /> Weekly overview</Link>
      </nav>
      <div className="spacer" />
      {OFFICE ? (
        <div style={{ padding: '0 var(--space-3)', display: 'grid', gap: 'var(--space-2)' }}>
          <span style={{ fontSize: 'var(--text-xs-size)', color: 'var(--color-text-subtle)' }}>Signed in as</span>
          <b style={{ fontWeight: 600 }}>{s.users.find((u) => u.id === s.currentUserId)?.name}</b>
          <button className="btn sm" onClick={async () => { await officeSignOut(); router.replace('/login'); }}>Sign out</button>
        </div>
      ) : (
      <div className="field" style={{ padding: '0 var(--space-3)' }}>
        <label htmlFor="as" style={{ fontSize: 'var(--text-xs-size)', color: 'var(--color-text-subtle)' }}>Viewing as</label>
        <select id="as" className="inp sel" style={{ width: '100%' }} value={s.currentUserId} onChange={(e) => switchUser(e.target.value)}>
          {s.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </div>
      )}
      <Link href="/settings" className="nav" aria-current={cur('/settings')}><Icon name="gear" /> Settings</Link>
    </aside>
  );
}
