'use client';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from './Icon';
import { useStore, createBoard } from '@/lib/store';

export function Sidebar() {
  const s = useStore();
  const path = usePathname();
  const router = useRouter();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const cur = (href: string) => (path === href ? 'page' : undefined);
  return (
    <aside className="side" aria-label="Workspace">
      <Link href="/" className="brand"><span className="mark"><i /></span>Weekly Horse</Link>
      <button className="searchbtn" disabled title="Search arrives with the command palette"><Icon name="search" /> Search <kbd>⌘K</kbd></button>
      <nav aria-label="Main">
        <Link href="/" className="nav" aria-current={cur('/')}><Icon name="home" /> Home</Link>
        <Link href="/inbox" className="nav" aria-current={cur('/inbox')}><Icon name="bell" /> Inbox</Link>
        <div className="sec">
          <span>{s.workspaces[0]?.name ?? 'Boards'}</span>
          <button className="btn ghost sm" aria-label="New board" onClick={() => setAdding((a) => !a)}><Icon name="plus" /></button>
        </div>
        {adding && (
          <form style={{ padding: '0 var(--space-3) var(--space-3)' }} onSubmit={async (e) => {
            e.preventDefault();
            if (!name.trim()) return;
            const b = await createBoard(name.trim());
            setName(''); setAdding(false); router.push(`/boards/${b.id}`);
          }}>
            <label className="sr-only" htmlFor="nb">Board name</label>
            <input id="nb" className="inp" autoFocus placeholder="Board name" value={name} onChange={(e) => setName(e.target.value)}
              onKeyDown={(e) => { if (e.key === 'Escape') setAdding(false); }} />
          </form>
        )}
        {s.boards.map((b) => (
          <Link key={b.id} href={`/boards/${b.id}`} className={`nav tone-${b.tone}`} aria-current={cur(`/boards/${b.id}`)}>
            <span className="dot" /> {b.name}
          </Link>
        ))}
        <div className="sec"><span>Dashboards</span></div>
        <Link href="/dashboards/weekly" className="nav" aria-current={cur('/dashboards/weekly')}><Icon name="chart" /> Weekly overview</Link>
      </nav>
      <div className="spacer" />
      <Link href="/settings" className="nav" aria-current={cur('/settings')}><Icon name="gear" /> Settings</Link>
    </aside>
  );
}
