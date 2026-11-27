'use client';
import { useState } from 'react';
import { Icon } from './Icon';
import { applyView, type ViewSettings } from '@/lib/view';
import type { State } from '@/lib/types';

const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export function Calendar({ boardId, s, view, onOpen }: { boardId: string; s: State; view: ViewSettings; onOpen: (id: string) => void }) {
  const cols = s.columns.filter((c) => c.boardId === boardId).sort((a, b) => a.position - b.position);
  const dateCol = cols.find((c) => c.type === 'date');
  const statusCol = cols.find((c) => c.type === 'status');
  const [cursor, setCursor] = useState(() => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), 1); });

  if (!dateCol) {
    return (
      <div className="boardwrap"><div className="empty card">
        <h2>This view needs a date column</h2>
        <p>Items appear on the day set in your first Date column. Add one from the table view.</p>
      </div></div>
    );
  }
  const items = applyView(s.items.filter((i) => i.boardId === boardId), s, cols, view);
  const byDay = new Map<string, typeof items>();
  items.forEach((i) => { const d = s.cells[`${i.id}:${dateCol.id}`]; if (typeof d === 'string' && d) byDay.set(d, [...(byDay.get(d) ?? []), i]); });
  const undated = items.filter((i) => !s.cells[`${i.id}:${dateCol.id}`]);

  const first = new Date(cursor.getFullYear(), cursor.getMonth(), 1);
  const lead = (first.getDay() + 6) % 7; // Monday first
  const start = new Date(first); start.setDate(1 - lead);
  const days = Array.from({ length: 42 }, (_, n) => { const d = new Date(start); d.setDate(start.getDate() + n); return d; });
  const weeks = days.slice(35).every((d) => d.getMonth() !== cursor.getMonth()) ? 5 : 6;
  const todayIso = iso(new Date());
  const title = cursor.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const shift = (n: number) => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + n, 1));

  return (
    <div className="boardwrap">
      <div className="calhead">
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg-size)', lineHeight: 'var(--text-lg-line)', letterSpacing: '-.015em' }} aria-live="polite">{title}</h2>
        <span className="spacer" />
        <button className="btn sm" onClick={() => shift(-1)} aria-label="Previous month"><span style={{ display: 'inline-flex', transform: 'rotate(90deg)' }}><Icon name="chev" /></span></button>
        <button className="btn sm" onClick={() => { const n = new Date(); setCursor(new Date(n.getFullYear(), n.getMonth(), 1)); }}>Today</button>
        <button className="btn sm" onClick={() => shift(1)} aria-label="Next month"><span style={{ display: 'inline-flex', transform: 'rotate(-90deg)' }}><Icon name="chev" /></span></button>
      </div>
      <div className="card calwrap">
        <div className="calgrid" role="grid" aria-label={title}>
          {DOW.map((d) => <div key={d} className="dow" role="columnheader">{d}</div>)}
          {days.slice(0, weeks * 7).map((d) => {
            const key = iso(d);
            const list = byDay.get(key) ?? [];
            return (
              <div key={key} role="gridcell" className={`day${d.getMonth() !== cursor.getMonth() ? ' out' : ''}${key === todayIso ? ' istoday' : ''}`}>
                <span className="dn num">{d.getDate()}</span>
                {list.slice(0, 3).map((i) => {
                  const lab = statusCol?.settings.labels?.find((l) => l.id === s.cells[`${i.id}:${statusCol.id}`]);
                  return <button key={i.id} className={`cchip tone-${lab?.tone ?? 'slate'}`} onClick={() => onOpen(i.id)} title={i.name}>{i.name}</button>;
                })}
                {list.length > 3 && <span className="more">+{list.length - 3} more</span>}
              </div>
            );
          })}
        </div>
      </div>
      {undated.length > 0 && <p className="sub" style={{ margin: 0 }}>{undated.length} {undated.length === 1 ? 'item has' : 'items have'} no date and {undated.length === 1 ? "isn't" : "aren't"} shown here.</p>}
    </div>
  );
}
