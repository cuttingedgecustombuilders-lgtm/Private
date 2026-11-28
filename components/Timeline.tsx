'use client';
import { useRef, useState } from 'react';
import { applyView, type ViewSettings } from '@/lib/view';
import type { State } from '@/lib/types';

const DAY = 24 * 3600 * 1000;
const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const parse = (v: string) => new Date(`${v}T00:00:00`);
const DAY_W = 32; // px per day (layout constant)

export function Timeline({ boardId, s, view, onOpen }: { boardId: string; s: State; view: ViewSettings; onOpen: (id: string) => void }) {
  const cols = s.columns.filter((c) => c.boardId === boardId).sort((a, b) => a.position - b.position);
  const tl = cols.find((c) => c.type === 'timeline');
  const statusCol = cols.find((c) => c.type === 'status');
  const scroller = useRef<HTMLDivElement>(null);
  const [offset, setOffset] = useState(0); // weeks shifted from the default window

  if (!tl) {
    return (
      <div className="boardwrap"><div className="empty card">
        <h2>This view needs a Timeline column</h2>
        <p>Bars span the start and end dates in a Timeline column. Add one from the table view.</p>
      </div></div>
    );
  }
  const items = applyView(s.items.filter((i) => i.boardId === boardId), s, cols, view);
  const rows = items.map((i) => ({ i, r: s.cells[`${i.id}:${tl.id}`] as string[] | null })).map((x) => ({ ...x, ok: Array.isArray(x.r) && x.r.length === 2 }));
  const dated = rows.filter((x) => x.ok).sort((a, b) => a.r![0].localeCompare(b.r![0])); // earliest start first
  const undated = rows.length - dated.length;

  const today = new Date(); today.setHours(0, 0, 0, 0);
  let min = dated.length ? Math.min(...dated.map((x) => parse(x.r![0]).getTime())) : today.getTime();
  let max = dated.length ? Math.max(...dated.map((x) => parse(x.r![1]).getTime())) : today.getTime() + 14 * DAY;
  min = Math.min(min, today.getTime()); max = Math.max(max, today.getTime());
  const start = new Date(min - 3 * DAY + offset * 7 * DAY); start.setDate(start.getDate() - ((start.getDay() + 6) % 7)); // back to the start of the week (Mon)
  const days = Math.ceil((max + 10 * DAY - start.getTime()) / DAY);
  const total = days * DAY_W;
  const x = (t: number) => ((t - start.getTime()) / DAY) * DAY_W;
  const weeks = Array.from({ length: Math.ceil(days / 7) }, (_, n) => new Date(start.getTime() + n * 7 * DAY));
  const todayX = x(today.getTime()) + DAY_W / 2;

  return (
    <div className="boardwrap">
      <div className="calhead">
        <span className="sub" style={{ margin: 0 }}>{dated.length} on the timeline{undated > 0 ? `, ${undated} without dates` : ''}</span>
        <span className="spacer" />
        <button className="btn sm" onClick={() => setOffset((o) => o - 1)}>Earlier</button>
        <button className="btn sm" onClick={() => { setOffset(0); scroller.current?.scrollTo({ left: Math.max(0, todayX - 240), behavior: 'smooth' }); }}>Today</button>
        <button className="btn sm" onClick={() => setOffset((o) => o + 1)}>Later</button>
      </div>
      <div className="card tlwrap">
        <div className="tlgrid" ref={scroller} tabIndex={0} role="region" aria-label="Timeline, scrollable">
          <div className="tlinner" style={{ width: total + 220 }}>
            <div className="tlhead">
              <div className="tlname tlcorner">Item</div>
              <div className="tlscale" style={{ width: total }}>
                {weeks.map((w, n) => <span key={n} className="tlweek num" style={{ left: n * 7 * DAY_W, width: 7 * DAY_W }}>{w.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>)}
              </div>
            </div>
            {dated.length === 0 && <div className="empty" style={{ padding: 'var(--space-8)' }}><h2>No dated items</h2><p>Set a start and end on an item and its bar will appear here.</p></div>}
            {dated.map(({ i, r }) => {
              const a = parse(r![0]).getTime(), b = parse(r![1]).getTime();
              const lab = statusCol?.settings.labels?.find((l) => l.id === s.cells[`${i.id}:${statusCol.id}`]);
              const left = x(a), width = Math.max(DAY_W, x(b) - x(a) + DAY_W);
              const days_ = Math.round((b - a) / DAY) + 1;
              return (
                <div className="tlrow" key={i.id}>
                  <div className="tlname" title={i.name}>{i.name}</div>
                  <div className="tltrack" style={{ width: total }}>
                    {weeks.map((_, n) => <i key={n} className="tlline" style={{ left: n * 7 * DAY_W }} />)}
                    <button className={`tlbar tone-${lab?.tone ?? 'slate'}`} style={{ left, width }} onClick={() => onOpen(i.id)}
                      aria-label={`${i.name}, ${iso(new Date(a))} to ${iso(new Date(b))}, ${days_} ${days_ === 1 ? 'day' : 'days'}${lab ? `, ${lab.name}` : ''}`}>
                      <span>{width > 96 ? i.name : ''}</span>
                    </button>
                  </div>
                </div>
              );
            })}
            <i className="tltoday" style={{ left: 220 + todayX }} aria-hidden="true" />
          </div>
        </div>
      </div>
    </div>
  );
}
