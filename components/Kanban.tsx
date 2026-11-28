'use client';
import { useState } from 'react';
import { Icon } from './Icon';
import * as store from '@/lib/store';
import { canEdit } from '@/lib/store';
import { applyView, type ViewSettings } from '@/lib/view';
import type { Item, State } from '@/lib/types';

const today = () => new Date().toISOString().slice(0, 10);
const fmt = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });

export function Kanban({ boardId, s, view, onOpen }: { boardId: string; s: State; view: ViewSettings; onOpen: (id: string) => void }) {
  const cols = s.columns.filter((c) => c.boardId === boardId).sort((a, b) => a.position - b.position);
  const statusCol = cols.find((c) => c.type === 'status');
  const dateCol = cols.find((c) => c.type === 'date');
  const peopleCol = cols.find((c) => c.type === 'people');
  const [dragId, setDragId] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const [announce, setAnnounce] = useState('');
  const ro = !canEdit(s);

  if (!statusCol) {
    return (
      <div className="boardwrap"><div className="empty card">
        <h2>This view needs a status column</h2>
        <p>Cards are sorted into lanes by status. Add a Status column in the table view first.</p>
      </div></div>
    );
  }
  const items = applyView(s.items.filter((i) => i.boardId === boardId), s, cols, view);
  const labels = statusCol.settings.labels ?? [];
  const lanes = [...labels.map((l) => ({ id: l.id as string | null, name: l.name, tone: l.tone })), { id: null as string | null, name: 'No status', tone: 'slate' as const }];
  const move = async (item: Item, laneId: string | null, laneName: string) => {
    await store.setCell(item.id, statusCol.id, laneId);
    setAnnounce(`${item.name} moved to ${laneName}`);
  };

  return (
    <div className="lanes">
      <div className="sr-only" role="status" aria-live="polite">{announce}</div>
      {lanes.map((lane) => {
        const inLane = items.filter((i) => (s.cells[`${i.id}:${statusCol.id}`] ?? null) === lane.id);
        return (
          <section key={lane.id ?? 'none'} className={`lane tone-${lane.tone}${over === (lane.id ?? 'none') ? ' over' : ''}`} aria-label={`${lane.name}, ${inLane.length} ${inLane.length === 1 ? "item" : "items"}`}
            onDragOver={(e) => { e.preventDefault(); setOver(lane.id ?? 'none'); }}
            onDragLeave={() => setOver((o) => (o === (lane.id ?? 'none') ? null : o))}
            onDrop={(e) => { e.preventDefault(); const it = s.items.find((i) => i.id === (e.dataTransfer.getData('text/plain') || dragId)); setOver(null); setDragId(null); if (it) move(it, lane.id, lane.name); }}>
            <header className="lanehead"><span className="pill" style={{ pointerEvents: 'none' }}>{lane.name}</span><span className="ct2">{inLane.length}</span></header>
            <ul className="cards">
              {inLane.length === 0 && <li className="lanehint">Nothing in this lane. Drag a card here.</li>}
              {inLane.map((i) => {
                const due = dateCol ? (s.cells[`${i.id}:${dateCol.id}`] as string | null) : null;
                const people = peopleCol ? ((s.cells[`${i.id}:${peopleCol.id}`] as string[] | null) ?? []) : [];
                const late = due && lane.name.toLowerCase() !== 'done' && due < today();
                return (
                  <li key={i.id} className={`kcard${dragId === i.id ? ' dragging' : ''}`} draggable={!ro} onDragStart={(e) => { e.dataTransfer.setData('text/plain', i.id); e.dataTransfer.effectAllowed = 'move'; setDragId(i.id); }} onDragEnd={() => { setDragId(null); setOver(null); }}>
                    <button className="ktitle" onClick={() => onOpen(i.id)}>{i.name}</button>
                    <div className="krow">
                      <span className="avs">{people.slice(0, 3).map((id) => { const u = s.users.find((x) => x.id === id); return u ? <span key={id} className={`av tone-${u.tone}`} title={u.name}>{u.initials}</span> : null; })}</span>
                      {due && <span className={`num kdue${late ? ' late' : ''}`}>{late && <Icon name="clock" />} {due === today() ? 'Today' : fmt(due)}</span>}
                    </div>
                    <label className="sr-only" htmlFor={`mv-${i.id}`}>Move {i.name} to another lane</label>
                    <select id={`mv-${i.id}`} className="movesel" disabled={ro} value={lane.id ?? ''} onChange={(e) => { const l = lanes.find((x) => (x.id ?? '') === e.target.value); if (l) move(i, l.id, l.name); }}>
                      {lanes.map((l) => <option key={l.id ?? 'none'} value={l.id ?? ''}>{l.name}</option>)}
                    </select>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
