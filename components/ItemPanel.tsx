'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Cell } from './BoardTable';
import { NameCell } from './Cells';
import * as store from '@/lib/store';
import { canEdit } from '@/lib/store';
import type { State, User } from '@/lib/types';

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// Render @FirstName mentions in bold, everything else as plain text (no HTML injection).
function Body({ text, users }: { text: string; users: User[] }) {
  const firsts = users.map((u) => u.name.split(' ')[0]);
  const re = new RegExp(`(@(?:${firsts.join('|')})\\b)`, 'gi');
  return <>{text.split(re).map((part, i) => (re.test(part) && part.startsWith('@') ? <strong key={i} className="mention">{part}</strong> : <span key={i}>{part}</span>))}</>;
}

export function ItemPanel({ itemId, s, onClose, onOpen }: { itemId: string; s: State; onClose: () => void; onOpen?: (id: string) => void }) {
  const item = s.items.find((i) => i.id === itemId);
  const [tab, setTab] = useState<'updates' | 'activity'>('updates');
  const [draft, setDraft] = useState('');
  const [subDraft, setSubDraft] = useState('');
  const ro = !canEdit(s);
  const closeRef = useRef<HTMLButtonElement>(null);
  const taRef = useRef<HTMLTextAreaElement>(null);
  const returnTo = useRef<Element | null>(null);

  useEffect(() => {
    returnTo.current = document.activeElement;
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.pop')) onClose(); };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); (returnTo.current as HTMLElement | null)?.focus?.(); };
  }, [onClose]);

  if (!item) return null;
  const cols = s.columns.filter((c) => c.boardId === item.boardId).sort((a, b) => a.position - b.position);
  const updates = s.updates.filter((u) => u.itemId === itemId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const activity = s.activity.filter((a) => a.itemId === itemId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const parent = item.parentId ? s.items.find((i) => i.id === item.parentId) : undefined;
  const kids = s.items.filter((k) => k.parentId === item.id).sort((a, b) => a.position - b.position);
  const who = (id: string) => s.users.find((u) => u.id === id);
  const post = async () => { if (!draft.trim()) return; await store.addUpdate(itemId, draft.trim()); setDraft(''); };

  return (
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <aside className="panel" role="dialog" aria-modal="true" aria-label={`Item: ${item.name}`}>
        <header className="panelhead">
          <div style={{ flex: 1, minWidth: 0, fontWeight: 600, fontSize: 'var(--text-lg-size)', lineHeight: 'var(--text-lg-line)' }}>
            <NameCell value={item.name} onSave={(v) => store.renameItem(item.id, v)} ro={ro} />
          </div>
          <button ref={closeRef} className="btn ghost sm" onClick={onClose} aria-label="Close panel"><Icon name="plus" /><span className="sr-only">Close</span></button>
        </header>
        {parent && onOpen && <p className="partof">Part of <button className="linkbtn" onClick={() => onOpen(parent.id)}>{parent.name}</button></p>}
        <dl className="fields">
          {cols.map((c) => (
            <div key={c.id} className="frow">
              <dt>{c.title}</dt>
              <dd><Cell col={c} item={item} s={s} /></dd>
            </div>
          ))}
        </dl>
        {!parent && (kids.length > 0 || !ro) && (
          <section className="subsec" aria-label="Subitems">
            <h3>Subitems <span className="ct2">{kids.length}</span></h3>
            <ul className="sublist">
              {kids.map((k) => (
                <li key={k.id}>{onOpen ? <button className="linkbtn" onClick={() => onOpen(k.id)}>{k.name}</button> : k.name}</li>
              ))}
            </ul>
            {!ro && (
              <form onSubmit={async (e) => { e.preventDefault(); if (!subDraft.trim()) return; await store.createSubitem(item.id, subDraft.trim()); setSubDraft(''); }} className="row">
                <label className="sr-only" htmlFor="panelsub">New subitem name</label>
                <input id="panelsub" className="inp" placeholder="+ Add subitem" value={subDraft} onChange={(e) => setSubDraft(e.target.value)} />
              </form>
            )}
          </section>
        )}
        <div className="tabs" role="tablist" aria-label="Item details" style={{ padding: '0 var(--space-6)' }}>
          <button className="tab" role="tab" aria-selected={tab === 'updates'} onClick={() => setTab('updates')}>Updates <span className="ct2">{updates.length}</span></button>
          <button className="tab" role="tab" aria-selected={tab === 'activity'} onClick={() => setTab('activity')}>Activity</button>
        </div>
        <div className="panelbody" role="tabpanel">
          {tab === 'updates' && (
            <>
              {ro ? <p className="stubnote" style={{ marginTop: 0 }}>You have view-only access, so you can read updates but not post them.</p> : (
              <form onSubmit={(e) => { e.preventDefault(); post(); }} className="composer">
                <label className="sr-only" htmlFor="upd">Write an update</label>
                <textarea id="upd" ref={taRef} className="inp ta" rows={3} placeholder="Write an update. Use @Name to mention someone."
                  value={draft} onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); post(); } }} />
                <div className="row">
                  {s.users.filter((u) => u.id !== s.currentUserId).slice(0, 3).map((u) => (
                    <button type="button" key={u.id} className="chip" onClick={() => { setDraft((d) => `${d}${d && !d.endsWith(' ') ? ' ' : ''}@${u.name.split(' ')[0]} `); taRef.current?.focus(); }}>@{u.name.split(' ')[0]}</button>
                  ))}
                  <span className="spacer" />
                  <button className="btn primary sm" type="submit" disabled={!draft.trim()}>Post update</button>
                </div>
              </form>)}
              {updates.length === 0 && (
                <div className="empty" style={{ padding: 'var(--space-8) var(--space-5)' }}>
                  <h2>No updates yet</h2>
                  <p>Notes, questions and decisions about this item will collect here.</p>
                </div>
              )}
              <ul className="feed">
                {updates.map((u) => {
                  const a = who(u.authorId);
                  return (
                    <li key={u.id} className="post">
                      <span className={`av tone-${a?.tone ?? 'slate'}`} style={{ marginLeft: 0, width: 32, height: 32 }}>{a?.initials}</span>
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div className="meta"><b>{a?.name ?? 'Someone'}</b> <span>{ago(u.createdAt)}</span>
                          {u.authorId === s.currentUserId && !ro && <button className="linkbtn" onClick={() => store.deleteUpdate(u.id)} aria-label="Delete update">Delete</button>}
                        </div>
                        <p className="body"><Body text={u.body} users={s.users} /></p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </>
          )}
          {tab === 'activity' && (
            activity.length === 0 ? (
              <div className="empty" style={{ padding: 'var(--space-8) var(--space-5)' }}>
                <h2>Nothing has changed yet</h2>
                <p>Edits to this item will be listed here as they happen.</p>
              </div>
            ) : (
              <ul className="feed">
                {activity.map((a) => (
                  <li key={a.id} className="post slim"><span className="num meta">{ago(a.createdAt)}</span><span><b>{a.userId === 'system' ? 'Automation' : who(a.userId)?.name}</b> {a.text}</span></li>
                ))}
              </ul>
            )
          )}
        </div>
      </aside>
    </>
  );
}
