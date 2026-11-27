'use client';
import { useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Popover } from './Popover';
import { DateCell, TimelineCell, NameCell, NumberCell, PeopleCell, StatusCell, TextCell } from './Cells';
import * as store from '@/lib/store';
import { canEdit } from '@/lib/store';
import { applyView, activeFilterCount, type ViewSettings } from '@/lib/view';
import type { CellValue, Column, ColumnType, Group, Item, State } from '@/lib/types';

const TYPES: { type: ColumnType; label: string; icon: string }[] = [
  { type: 'status', label: 'Status', icon: 'check' },
  { type: 'people', label: 'People', icon: 'user' },
  { type: 'date', label: 'Date', icon: 'calendar' },
  { type: 'timeline', label: 'Timeline', icon: 'timeline' },
  { type: 'numbers', label: 'Numbers', icon: 'hash' },
  { type: 'text', label: 'Text', icon: 'text' },
];
// Column widths in px (layout config, not colour/spacing tokens). The item column takes the rest.
const COL_W: Record<ColumnType, number> = { status: 150, people: 130, date: 120, timeline: 190, numbers: 130, text: 200 };
const NAME_MIN = 280;
const MORE_W = 48;
const iconFor = (t: ColumnType) => TYPES.find((x) => x.type === t)?.icon ?? 'text';

export function Cell({ col, item, s }: { col: Column; item: Item; s: State }) {
  const value: CellValue = s.cells[`${item.id}:${col.id}`] ?? null;
  const set = (v: CellValue) => store.setCell(item.id, col.id, v);
  const ro = !canEdit(s);
  switch (col.type) {
    case 'status': return <StatusCell col={col} value={value} onChange={set} ro={ro} />;
    case 'people': return <PeopleCell col={col} value={value} users={s.users} onChange={set} ro={ro} />;
    case 'date': {
      const sc = s.columns.find((c) => c.boardId === item.boardId && c.type === 'status');
      const lab = sc?.settings.labels?.find((l) => l.id === s.cells[`${item.id}:${sc.id}`]);
      return <DateCell col={col} value={value} done={lab?.name.toLowerCase() === 'done'} onChange={set} ro={ro} />;
    }
    case 'timeline': return <TimelineCell col={col} value={value} onChange={set} ro={ro} />;
    case 'numbers': return <NumberCell col={col} value={value} onChange={set} ro={ro} />;
    default: return <TextCell col={col} value={value} onChange={set} ro={ro} />;
  }
}

function AddItemRow({ boardId, groupId, span, ro }: { boardId: string; groupId: string; span: number; ro: boolean }) {
  const [v, setV] = useState('');
  const busy = useRef(false);
  return (
    <tr className="addrow">
      <td colSpan={span}>
        <label className="sr-only" htmlFor={`add-${groupId}`}>Add item to this group</label>
        <input id={`add-${groupId}`} value={v} placeholder={ro ? 'View-only access' : '+ Add item'} disabled={ro} onChange={(e) => setV(e.target.value)}
          onKeyDown={async (e) => {
            if (e.key === 'Enter' && v.trim() && !busy.current) { busy.current = true; try { await store.createItem(boardId, groupId, v.trim()); setV(''); } finally { busy.current = false; } }
            if (e.key === 'Escape') setV('');
          }} />
      </td>
    </tr>
  );
}

function ColumnHeader({ col, ro }: { col: Column; ro: boolean }) {
  const [renaming, setRenaming] = useState(false);
  const [draft, setDraft] = useState(col.title);
  return (
    <th scope="col">
      <div className="hd">
        <Icon name={iconFor(col.type)} />
        {renaming ? (
          <input className="cellinp" autoFocus value={draft} aria-label="Column name" onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { setRenaming(false); if (draft.trim()) store.renameColumn(col.id, draft.trim()); }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') { setDraft(col.title); setRenaming(false); } }} />
        ) : <span>{col.title}</span>}
        {!ro && <Popover label={`${col.title} column menu`} align="right"
          trigger={({ toggle, ref, open }) => (
            <button ref={ref} onClick={toggle} aria-label={`${col.title} column menu`} aria-haspopup="menu" aria-expanded={open}><Icon name="more" /></button>
          )}>
          {(close) => (
            <>
              <button role="menuitem" className="opt" onClick={() => { setDraft(col.title); setRenaming(true); close(); }}>Rename</button>
              <button role="menuitem" className="opt" onClick={() => { store.deleteColumn(col.id); close(); }}><Icon name="trash" /> Delete column</button>
            </>
          )}
        </Popover>}
      </div>
    </th>
  );
}

function GroupBlock({ group, cols, s, boardId, view, onOpen }: { group: Group; cols: Column[]; s: State; boardId: string; view: ViewSettings; onOpen: (id: string) => void }) {
  const all = s.items.filter((i) => i.groupId === group.id);
  const items = applyView(all, s, cols, view);
  const filtered = activeFilterCount(view) > 0;
  const ro = !canEdit(s);
  const [draft, setDraft] = useState<string | null>(null);
  const span = cols.length + 2;
  return (
    <section className={`card tone-${group.tone}`} aria-label={group.title}>
      <div className="grp">
        <button className="chev" aria-expanded={!group.collapsed} aria-label={`${group.collapsed ? 'Expand' : 'Collapse'} ${group.title}`}
          onClick={() => store.updateGroup(group.id, { collapsed: !group.collapsed })}><Icon name="chev" /></button>
        <span className="dot" />
        {ro ? <span style={{ fontWeight: 600 }}>{group.title}</span> : draft === null ? (
          <button className="txt" style={{ width: 'auto', fontWeight: 600 }} onClick={() => setDraft(group.title)} aria-label={`Rename group ${group.title}`}>{group.title}</button>
        ) : (
          <input className="cellinp" style={{ width: 220 }} autoFocus value={draft} aria-label="Group name" onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { if (draft.trim()) store.updateGroup(group.id, { title: draft.trim() }); setDraft(null); }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setDraft(null); }} />
        )}
        <span className="ct">{filtered ? `${items.length} of ${all.length}` : items.length}</span>
      </div>
      {!group.collapsed && (
        <div className="tscroll" tabIndex={0} role="region" aria-label={`${group.title} table, scrollable`}>
        <table className="bt" aria-label={group.title} style={{ minWidth: NAME_MIN + MORE_W + cols.reduce((n, c) => n + COL_W[c.type], 0) }}>
          <colgroup><col />{cols.map((c) => <col key={c.id} style={{ width: COL_W[c.type] }} />)}<col style={{ width: MORE_W }} /></colgroup>
          <thead>
            <tr><th scope="col">Item</th>{cols.map((c) => <ColumnHeader key={c.id} col={c} ro={ro} />)}<th scope="col"><span className="sr-only">Row actions</span></th></tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={span} style={{ color: 'var(--color-text-subtle)', height: 'var(--layout-row-comfortable)' }}>
                {filtered && all.length > 0 ? 'Nothing in this group matches your filters.' : 'No items here yet. Type below and press Enter.'}
              </td></tr>
            )}
            {items.map((item) => (
              <tr key={item.id}>
                <td className="name"><div className="nm"><NameCell value={item.name} onSave={(v) => store.renameItem(item.id, v)} ro={ro} />
                  <button className="openbtn" onClick={() => onOpen(item.id)} aria-label={`Open ${item.name}`}>Open</button></div></td>
                {cols.map((c) => <td key={c.id} className={c.type === 'numbers' ? 'right' : undefined}><Cell col={c} item={item} s={s} /></td>)}
                <td>
                  {!ro && <Popover label={`${item.name} actions`} align="right"
                    trigger={({ toggle, ref, open }) => (
                      <button ref={ref} className="btn ghost sm" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${item.name}`}><Icon name="more" /></button>
                    )}>
                    {(close) => <button role="menuitem" className="opt" onClick={() => { store.archiveItem(item.id); close(); }}><Icon name="trash" /> Delete item</button>}
                  </Popover>}
                </td>
              </tr>
            ))}
            <AddItemRow boardId={boardId} groupId={group.id} span={span} ro={ro} />
          </tbody>
        </table>
        </div>
      )}
    </section>
  );
}

export function BoardTable({ boardId, s, view, onOpen, tools }: { boardId: string; s: State; view: ViewSettings; onOpen: (id: string) => void; tools: React.ReactNode }) {
  const groups = useMemo(() => s.groups.filter((g) => g.boardId === boardId).sort((a, b) => a.position - b.position), [s.groups, boardId]);
  const cols = useMemo(() => s.columns.filter((c) => c.boardId === boardId).sort((a, b) => a.position - b.position), [s.columns, boardId]);
  const [newGroup, setNewGroup] = useState('');
  const ro = !canEdit(s);
  return (
    <>
      <div className="toolbar">
        {tools}
        <span className="spacer" />
        {!ro && <Popover label="Add column"
          trigger={({ toggle, ref, open }) => (
            <button ref={ref} className="btn sm" onClick={toggle} aria-haspopup="menu" aria-expanded={open}><Icon name="plus" /> Column</button>
          )}>
          {(close) => (
            <>
              <div className="menuhead">Column type</div>
              {TYPES.map((t) => (
                <button key={t.type} role="menuitem" className="opt" onClick={async () => { await store.createColumn(boardId, t.type, t.label); close(); }}>
                  <Icon name={t.icon} /> {t.label}
                </button>
              ))}
            </>
          )}
        </Popover>}
      </div>
      <div className="boardwrap">
        {groups.length === 0 && (
          <div className="empty card">
            <h2>This board is a blank page</h2>
            <p>Add a group to start sorting work into sections.</p>
          </div>
        )}
        {groups.map((g) => <GroupBlock key={g.id} group={g} cols={cols} s={s} boardId={boardId} view={view} onOpen={onOpen} />)}
        <form onSubmit={async (e) => { e.preventDefault(); if (newGroup.trim()) { await store.createGroup(boardId, newGroup.trim()); setNewGroup(''); } }}
          style={{ display: 'flex', gap: 'var(--space-3)', maxWidth: 420 }}>
          <label className="sr-only" htmlFor="new-group">New group name</label>
          <input id="new-group" className="inp" placeholder="New group name" disabled={ro} value={newGroup} onChange={(e) => setNewGroup(e.target.value)} />
          <button className="btn" type="submit" disabled={ro || !newGroup.trim()}><Icon name="plus" /> Add group</button>
        </form>
      </div>
    </>
  );
}
