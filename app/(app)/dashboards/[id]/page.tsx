'use client';
import { useMemo, useState } from 'react';
import { useStore } from '@/lib/store';
import type { State, Tone } from '@/lib/types';

const today = () => new Date().toISOString().slice(0, 10);

function compute(s: State, boardId: string) {
  const boards = boardId === 'all' ? s.boards : s.boards.filter((b) => b.id === boardId);
  const ids = new Set(boards.map((b) => b.id));
  const items = s.items.filter((i) => ids.has(i.boardId) && !i.parentId);
  const byStatus = new Map<string, { name: string; tone: Tone; n: number }>();
  const byPerson = new Map<string, number>();
  let done = 0, overdue = 0, unassigned = 0, withStatus = 0;
  const upcoming: { id: string; boardId: string; name: string; due: string }[] = [];
  for (const i of items) {
    const cols = s.columns.filter((c) => c.boardId === i.boardId);
    const sc = cols.find((c) => c.type === 'status');
    const lab = sc?.settings.labels?.find((l) => l.id === s.cells[`${i.id}:${sc.id}`]);
    const isDone = lab?.name.toLowerCase() === 'done';
    if (lab) { withStatus++; const k = lab.name.toLowerCase(); const cur = byStatus.get(k); byStatus.set(k, { name: lab.name, tone: lab.tone, n: (cur?.n ?? 0) + 1 }); }
    if (isDone) done++;
    const people = cols.filter((c) => c.type === 'people').flatMap((c) => { const v = s.cells[`${i.id}:${c.id}`]; return Array.isArray(v) ? v : []; });
    if (people.length === 0) unassigned++;
    if (!isDone) people.forEach((p) => byPerson.set(p, (byPerson.get(p) ?? 0) + 1));
    const dc = cols.find((c) => c.type === 'date');
    const due = dc ? s.cells[`${i.id}:${dc.id}`] : null;
    if (typeof due === 'string' && due && !isDone) {
      if (due < today()) overdue++;
      upcoming.push({ id: i.id, boardId: i.boardId, name: i.name, due });
    }
  }
  upcoming.sort((a, b) => a.due.localeCompare(b.due));
  return { total: items.length, done, overdue, unassigned, withStatus,
    status: [...byStatus.values()].sort((a, b) => b.n - a.n),
    people: [...byPerson.entries()].map(([id, n]) => ({ user: s.users.find((u) => u.id === id)!, n })).filter((x) => x.user).sort((a, b) => b.n - a.n),
    upcoming: upcoming.slice(0, 5) };
}

function Bars({ title, rows, table }: { title: string; rows: { key: string; label: string; n: number; tone: string }[]; table: boolean }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  const total = rows.reduce((a, r) => a + r.n, 0);
  return (
    <section className="card widget" aria-label={title}>
      <h2 className="wt">{title}</h2>
      {rows.length === 0 ? <p className="sub">No data for this selection yet.</p> : table ? (
        <table className="plain"><thead><tr><th scope="col">Name</th><th scope="col" className="right">Items</th></tr></thead>
          <tbody>{rows.map((r) => <tr key={r.key}><td>{r.label}</td><td className="num right">{r.n}</td></tr>)}</tbody></table>
      ) : (
        <ul className="hbars">
          {rows.map((r) => (
            <li key={r.key} className="hbar" tabIndex={0} aria-label={`${r.label}: ${r.n} of ${total} items`} data-tip={`${r.label} · ${r.n} of ${total} (${Math.round((r.n / total) * 100)}%)`}>
              <span className="hl">{r.label}</span>
              <span className="track"><span className="fill" style={{ width: `${(r.n / max) * 100}%` }} /></span>
              <span className="hv num">{r.n}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export default function Dashboard() {
  const s = useStore();
  const [board, setBoard] = useState('all');
  const [table, setTable] = useState(false);
  const d = useMemo(() => compute(s, board), [s, board]);
  const pct = d.total ? Math.round((d.done / d.total) * 100) : 0;
  return (
    <div className="page">
      <div style={{ display: 'flex', gap: 'var(--space-4)', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: 220 }}>
          <h1>Weekly overview</h1>
          <p className="sub">How work is moving across your boards.</p>
        </div>
        <div className="field">
          <label htmlFor="db-board">Boards</label>
          <select id="db-board" className="inp sel" value={board} onChange={(e) => setBoard(e.target.value)}>
            <option value="all">All boards</option>
            {s.boards.map((b) => <option key={b.id} value={b.id}>{b.name}{s.workspaces.length > 1 ? ` · ${s.workspaces.find((w) => w.id === b.workspaceId)?.name ?? ''}` : ''}</option>)}
          </select>
        </div>
        <button className="btn" aria-pressed={table} onClick={() => setTable((t) => !t)}>{table ? 'Show charts' : 'Show as tables'}</button>
      </div>

      {d.total === 0 ? (
        <div className="empty card" style={{ marginTop: 'var(--space-7)' }}><h2>No items to report on</h2><p>Add a few items to a board and the numbers show up here.</p></div>
      ) : (
        <>
          <div className="tiles">
            <div className="tile"><span className="tl">Items</span><span className="tv num">{d.total}</span></div>
            <div className="tile"><span className="tl">Done</span><span className="tv num">{pct}%</span><span className="td num">{d.done} of {d.total}</span></div>
            <div className="tile"><span className="tl">Overdue</span><span className={`tv num${d.overdue ? ' bad' : ''}`}>{d.overdue}</span><span className="td">not done, past due</span></div>
            <div className="tile"><span className="tl">Unassigned</span><span className="tv num">{d.unassigned}</span><span className="td">no owner yet</span></div>
          </div>
          <div className="widgets">
            <Bars title="Items by status" table={table} rows={d.status.map((x) => ({ key: x.name, label: x.name, n: x.n, tone: x.tone }))} />
            <Bars title="Open items per person" table={table} rows={d.people.map((x) => ({ key: x.user.id, label: x.user.name, n: x.n, tone: 'teal' }))} />
            <section className="card widget" aria-label="Due soon">
              <h2 className="wt">Due soon</h2>
              {d.upcoming.length === 0 ? <p className="sub">Nothing coming up. Enjoy it.</p> : (
                <ul className="plainlist">
                  {d.upcoming.map((u) => (
                    <li key={u.id}><a href={`/boards/${u.boardId}?item=${u.id}`}>{u.name}</a>
                      <span className={`num${u.due < today() ? ' late' : ''}`}>{new Date(`${u.due}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span></li>
                  ))}
                </ul>
              )}
            </section>
          </div>
        </>
      )}
    </div>
  );
}
