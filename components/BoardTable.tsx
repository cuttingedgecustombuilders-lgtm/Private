'use client';
import { Fragment, useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Popover } from './Popover';
import { DateCell, TimelineCell, LongTextCell, NameCell, NumberCell, PeopleCell, StatusCell, TextCell } from './Cells';
import * as store from '@/lib/store';
import { canEdit } from '@/lib/store';
import { applyView, buildView, childrenFor, activeFilterCount, groupItems, type VGroup, type ViewSettings } from '@/lib/view';
import { stepTarget } from '@/lib/order';
import { LabelEditor } from './LabelEditor';
import type { CellValue, Column, ColumnType, Group, Item, State } from '@/lib/types';

const TYPES: { type: ColumnType; label: string; icon: string }[] = [
  { type: 'status', label: 'Status', icon: 'check' },
  { type: 'people', label: 'People', icon: 'user' },
  { type: 'date', label: 'Date', icon: 'calendar' },
  { type: 'timeline', label: 'Timeline', icon: 'timeline' },
  { type: 'numbers', label: 'Numbers', icon: 'hash' },
  { type: 'text', label: 'Text', icon: 'text' },
  { type: 'long_text', label: 'Long text', icon: 'text' },
];
// Column widths in px (layout config, not colour/spacing tokens). The item column takes the rest.
const COL_W: Record<ColumnType, number> = { status: 150, people: 130, date: 120, timeline: 190, numbers: 130, text: 200, long_text: 240 };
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
    case 'long_text': return <LongTextCell col={col} value={value} onChange={set} ro={ro} />;
    default: return <TextCell col={col} value={value} onChange={set} ro={ro} />;
  }
}

// Drag and drop state shared by the whole board. The keyboard route (the menus) uses the same store calls.
type Drag = { kind: 'item' | 'group' | 'column'; id: string } | null;
type Hint = { kind: 'item' | 'group' | 'column'; id: string; where: 'before' | 'after' } | { kind: 'item-end'; id: string } | null;
interface Dnd {
  drag: Drag; setDrag: (d: Drag) => void;
  hint: Hint; setHint: (h: Hint) => void;
  canReorderItems: boolean;          // false while a sort or filter is on: the visible order is not the real order
  announce: (m: string) => void;
}
const REASON = 'Clear the sort, filters and grouping to reorder items';
const sameHint = (a: Hint, b: Hint) => JSON.stringify(a) === JSON.stringify(b);
function startDrag(e: React.DragEvent, d: NonNullable<Drag>, dnd: Dnd, preview: string) {
  e.dataTransfer.setData('text/plain', d.id);
  e.dataTransfer.effectAllowed = 'move';
  const el = (e.currentTarget as HTMLElement).closest(preview);
  if (el) e.dataTransfer.setDragImage(el, 16, 16);
  dnd.setDrag(d);
}
const endDrag = (dnd: Dnd) => { dnd.setDrag(null); dnd.setHint(null); };

// Subitems: shown under their parent when it is opened. The open/closed state lives with the board.
interface Subs { expanded: Set<string>; toggle: (id: string) => void; open: (id: string) => void; focusFor: string | null; clearFocus: () => void }

function AddSubRow({ parent, span, subs }: { parent: Item; span: number; subs: Subs }) {
  const [v, setV] = useState('');
  const busy = useRef(false);
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => { if (subs.focusFor === parent.id) { input.current?.focus(); subs.clearFocus(); } }, [subs.focusFor]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <tr className="addrow subadd">
      <td colSpan={span}>
        <label className="sr-only" htmlFor={`sub-${parent.id}`}>Add a subitem to {parent.name}</label>
        <input ref={input} id={`sub-${parent.id}`} value={v} placeholder="+ Add subitem" onChange={(e) => setV(e.target.value)}
          onKeyDown={async (e) => {
            if (e.key === 'Enter' && v.trim() && !busy.current) { busy.current = true; try { await store.createSubitem(parent.id, v.trim()); setV(''); } finally { busy.current = false; } }
            if (e.key === 'Escape') setV('');
          }} />
      </td>
    </tr>
  );
}

function SubRow({ item, siblings, cols, s, ro, canOrder, onOpen, dnd }: { item: Item; siblings: Item[]; cols: Column[]; s: State; ro: boolean; canOrder: boolean; onOpen: (id: string) => void; dnd: Dnd }) {
  const up = stepTarget(siblings, item.id, -1), down = stepTarget(siblings, item.id, 1);
  return (
    <tr className="subrow">
      <td className="name"><div className="nm">
        <span className="subtick" aria-hidden="true" />
        <NameCell value={item.name} onSave={(v) => store.renameItem(item.id, v)} ro={ro} />
        <button className="openbtn" onClick={() => onOpen(item.id)} aria-label={`Open ${item.name}`}>Open</button></div></td>
      {cols.map((c) => <td key={c.id} className={c.type === 'numbers' ? 'right' : undefined}><Cell col={c} item={item} s={s} /></td>)}
      <td>
        {!ro && <Popover label={`${item.name} actions`} align="right"
          trigger={({ toggle, ref, open }) => (
            <button ref={ref} className="btn ghost sm" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for subitem ${item.name}`}><Icon name="more" /></button>
          )}>
          {(close) => (
            <>
              <button role="menuitem" className="opt" disabled={!canOrder || up === undefined} title={canOrder ? undefined : REASON}
                onClick={() => { store.moveSubitem(item.id, up ?? null); dnd.announce(`Moved ${item.name} up`); close(); }}>Move up</button>
              <button role="menuitem" className="opt" disabled={!canOrder || down === undefined} title={canOrder ? undefined : REASON}
                onClick={() => { store.moveSubitem(item.id, down ?? null); dnd.announce(`Moved ${item.name} down`); close(); }}>Move down</button>
              {!canOrder && <div className="menuhead">{REASON}</div>}
              <button role="menuitem" className="opt" onClick={() => { store.archiveItem(item.id); close(); }}><Icon name="trash" /> Delete subitem</button>
            </>
          )}
        </Popover>}
      </td>
    </tr>
  );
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

function ColumnHeader({ col, cols, ro, dnd, s }: { col: Column; cols: Column[]; ro: boolean; dnd: Dnd; s: State }) {
  const [renaming, setRenaming] = useState(false);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(col.title);
  return (
    <th scope="col"
      className={`${dnd.hint?.kind === 'column' && dnd.hint.id === col.id ? `drop-${dnd.hint.where}` : ''}${dnd.drag?.kind === 'column' && dnd.drag.id === col.id ? ' dragging' : ''}`}
      onDragOver={(e) => {
        if (dnd.drag?.kind !== 'column' || dnd.drag.id === col.id) return;
        e.preventDefault();
        const r = e.currentTarget.getBoundingClientRect();
        const h: Hint = { kind: 'column', id: col.id, where: e.clientX < r.left + r.width / 2 ? 'before' : 'after' };
        if (!sameHint(h, dnd.hint)) dnd.setHint(h);
      }}
      onDrop={(e) => {
        if (dnd.drag?.kind !== 'column') return;
        e.preventDefault();
        const where = dnd.hint?.kind === 'column' && dnd.hint.id === col.id ? dnd.hint.where : 'before';
        const idx = cols.findIndex((c) => c.id === col.id);
        const before = where === 'before' ? col.id : (cols[idx + 1]?.id ?? null);
        const moving = cols.find((c) => c.id === dnd.drag!.id);
        store.moveColumn(dnd.drag.id, before);
        if (moving) dnd.announce(`Moved column ${moving.title}`);
        endDrag(dnd);
      }}>
      <div className="hd">
        {!ro && <button className="grip" draggable aria-label={`Drag to reorder column ${col.title}`} title="Drag to reorder"
          onDragStart={(e) => startDrag(e, { kind: 'column', id: col.id }, dnd, 'th')} onDragEnd={() => endDrag(dnd)}><Icon name="grip" /></button>}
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
              {col.type === 'status' && <button role="menuitem" className="opt" onClick={() => { setEditing(true); close(); }}>Edit labels…</button>}
              <button role="menuitem" className="opt" disabled={stepTarget(cols, col.id, -1) === undefined}
                onClick={() => { store.moveColumn(col.id, stepTarget(cols, col.id, -1) ?? null); dnd.announce(`Moved column ${col.title} left`); close(); }}>Move left</button>
              <button role="menuitem" className="opt" disabled={stepTarget(cols, col.id, 1) === undefined}
                onClick={() => { store.moveColumn(col.id, stepTarget(cols, col.id, 1) ?? null); dnd.announce(`Moved column ${col.title} right`); close(); }}>Move right</button>
              <button role="menuitem" className="opt" onClick={() => { store.deleteColumn(col.id); close(); }}><Icon name="trash" /> Delete column</button>
            </>
          )}
        </Popover>}
      </div>
      {editing && <LabelEditor col={col} s={s} onClose={() => setEditing(false)} />}
    </th>
  );
}

function GroupBlock({ group: realGroup, groups, cols, s, boardId, view, onOpen, dnd, subs, virtual }: { group: Group; groups: Group[]; cols: Column[]; s: State; boardId: string; view: ViewSettings; onOpen: (id: string) => void; dnd: Dnd; subs: Subs; virtual?: VGroup }) {
  // `virtual` = a group made by "group by": it only shows items, it is not a real group you can rename, move or add to
  const [vCollapsed, setVCollapsed] = useState(false);
  const group: Group = virtual ? { id: `v-${virtual.key}`, boardId, title: virtual.title, tone: virtual.tone, position: 0, collapsed: vCollapsed } : realGroup;
  const all = virtual ? virtual.items : s.items.filter((i) => i.groupId === group.id && !i.parentId);
  const { matches, filtering } = buildView(s, cols, view);
  const doneId = (cols.find((c) => c.type === 'status')?.settings.labels ?? []).find((l) => l.name.trim().toLowerCase() === 'done')?.id;
  const statusColId = cols.find((c) => c.type === 'status')?.id;
  const items = virtual ? virtual.items : applyView(all, s, cols, view);
  const ordered = [...all].sort((a, b) => a.position - b.position);
  const filtered = !virtual && activeFilterCount(view) > 0;
  const ro = !canEdit(s);
  const chromeRo = ro || !!virtual;          // group header controls are for real groups only
  const [draft, setDraft] = useState<string | null>(null);
  const span = cols.length + 2;
  return (
    <section className={`card tone-${group.tone}${dnd.hint?.kind === 'group' && dnd.hint.id === group.id ? ` drop-${dnd.hint.where}` : ''}${dnd.hint?.kind === 'item-end' && dnd.hint.id === group.id ? ' drop-into' : ''}${dnd.drag?.kind === 'group' && dnd.drag.id === group.id ? ' dragging' : ''}`} aria-label={group.title}
      onDragOver={(e) => {
        if (dnd.drag?.kind === 'group' && dnd.drag.id !== group.id) {
          e.preventDefault();
          const r = e.currentTarget.getBoundingClientRect();
          const h: Hint = { kind: 'group', id: group.id, where: e.clientY < r.top + r.height / 2 ? 'before' : 'after' };
          if (!sameHint(h, dnd.hint)) dnd.setHint(h);
        } else if (dnd.drag?.kind === 'item' && dnd.canReorderItems) {
          e.preventDefault();                                       // a row handler may already have set a more exact hint
          if (dnd.hint?.kind !== 'item' && !(dnd.hint?.kind === 'item-end' && dnd.hint.id === group.id)) dnd.setHint({ kind: 'item-end', id: group.id });
        }
      }}
      onDrop={(e) => {
        if (dnd.drag?.kind === 'group') {
          e.preventDefault();
          const where = dnd.hint?.kind === 'group' && dnd.hint.id === group.id ? dnd.hint.where : 'before';
          const idx = groups.findIndex((g) => g.id === group.id);
          const moving = groups.find((g) => g.id === dnd.drag!.id);
          store.moveGroup(dnd.drag.id, where === 'before' ? group.id : (groups[idx + 1]?.id ?? null));
          if (moving) dnd.announce(`Moved group ${moving.title}`);
          endDrag(dnd);
        } else if (dnd.drag?.kind === 'item' && dnd.canReorderItems) {
          e.preventDefault();                                       // dropped on the header, a gap, or an empty or collapsed group: add at the end
          const it = s.items.find((i) => i.id === dnd.drag!.id);
          store.moveItem(dnd.drag.id, group.id, null);
          if (it) dnd.announce(`Moved ${it.name} to ${group.title}`);
          endDrag(dnd);
        }
      }}>
      <div className="grp">
        {!chromeRo && <button className="grip" draggable aria-label={`Drag to reorder group ${group.title}`} title="Drag to reorder"
          onDragStart={(e) => startDrag(e, { kind: 'group', id: group.id }, dnd, 'section')} onDragEnd={() => endDrag(dnd)}><Icon name="grip" /></button>}
        <button className="chev" aria-expanded={!group.collapsed} aria-label={`${group.collapsed ? 'Expand' : 'Collapse'} ${group.title}`}
          onClick={() => (virtual ? setVCollapsed((v) => !v) : store.updateGroup(group.id, { collapsed: !group.collapsed }))}><Icon name="chev" /></button>
        <span className="dot" />
        {chromeRo ? <span style={{ fontWeight: 600 }}>{group.title}</span> : draft === null ? (
          <button className="txt" style={{ width: 'auto', fontWeight: 600 }} onClick={() => setDraft(group.title)} aria-label={`Rename group ${group.title}`}>{group.title}</button>
        ) : (
          <input className="cellinp" style={{ width: 220 }} autoFocus value={draft} aria-label="Group name" onChange={(e) => setDraft(e.target.value)}
            onBlur={() => { if (draft.trim()) store.updateGroup(group.id, { title: draft.trim() }); setDraft(null); }}
            onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setDraft(null); }} />
        )}
        <span className="ct">{filtered ? `${items.length} of ${all.length}` : items.length}</span>
        {!chromeRo && <Popover label={`${group.title} group menu`}
          trigger={({ toggle, ref, open }) => (
            <button ref={ref} className="btn ghost sm" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`${group.title} group menu`}><Icon name="more" /></button>
          )}>
          {(close) => (
            <>
              <button role="menuitem" className="opt" disabled={stepTarget(groups, group.id, -1) === undefined}
                onClick={() => { store.moveGroup(group.id, stepTarget(groups, group.id, -1) ?? null); dnd.announce(`Moved group ${group.title} up`); close(); }}>Move up</button>
              <button role="menuitem" className="opt" disabled={stepTarget(groups, group.id, 1) === undefined}
                onClick={() => { store.moveGroup(group.id, stepTarget(groups, group.id, 1) ?? null); dnd.announce(`Moved group ${group.title} down`); close(); }}>Move down</button>
            </>
          )}
        </Popover>}
      </div>
      {!group.collapsed && (
        <div className="tscroll" tabIndex={0} role="region" aria-label={`${group.title} table, scrollable`}>
        <table className="bt" aria-label={group.title} style={{ minWidth: NAME_MIN + MORE_W + cols.reduce((n, c) => n + COL_W[c.type], 0) }}>
          <colgroup><col />{cols.map((c) => <col key={c.id} style={{ width: COL_W[c.type] }} />)}<col style={{ width: MORE_W }} /></colgroup>
          <thead>
            <tr><th scope="col">Item</th>{cols.map((c) => <ColumnHeader key={c.id} col={c} cols={cols} ro={ro} dnd={dnd} s={s} />)}<th scope="col"><span className="sr-only">Row actions</span></th></tr>
          </thead>
          <tbody>
            {items.length === 0 && (
              <tr><td colSpan={span} style={{ color: 'var(--color-text-subtle)', height: 'var(--layout-row-comfortable)' }}>
                {filtered && all.length > 0 ? 'Nothing in this group matches your filters.' : 'Nothing here yet. Type a name below and press Enter.'}
              </td></tr>
            )}
            {items.map((item) => {
              const kidsAll = s.items.filter((k) => k.parentId === item.id);
              const shownKids = childrenFor(item, s, cols, view);
              const forced = filtering && !matches(item) && shownKids.length > 0;       // found only through a subitem: show it
              const isOpen = subs.expanded.has(item.id) || forced;
              const done = doneId && statusColId ? kidsAll.filter((k) => s.cells[`${k.id}:${statusColId}`] === doneId).length : null;
              return (
              <Fragment key={item.id}>
              <tr
                className={`${dnd.hint?.kind === 'item' && dnd.hint.id === item.id ? `drop-${dnd.hint.where}` : ''}${dnd.drag?.kind === 'item' && dnd.drag.id === item.id ? ' dragging' : ''}`}
                onDragOver={(e) => {
                  if (dnd.drag?.kind !== 'item' || !dnd.canReorderItems || dnd.drag.id === item.id) return;
                  e.preventDefault(); e.stopPropagation();
                  const r = e.currentTarget.getBoundingClientRect();
                  const h: Hint = { kind: 'item', id: item.id, where: e.clientY < r.top + r.height / 2 ? 'before' : 'after' };
                  if (!sameHint(h, dnd.hint)) dnd.setHint(h);
                }}
                onDrop={(e) => {
                  if (dnd.drag?.kind !== 'item' || !dnd.canReorderItems) return;
                  e.preventDefault(); e.stopPropagation();
                  const where = dnd.hint?.kind === 'item' && dnd.hint.id === item.id ? dnd.hint.where : 'before';
                  const idx = ordered.findIndex((i) => i.id === item.id);
                  const moving = s.items.find((i) => i.id === dnd.drag!.id);
                  store.moveItem(dnd.drag.id, group.id, where === 'before' ? item.id : (ordered[idx + 1]?.id ?? null));
                  if (moving) dnd.announce(moving.groupId === group.id ? `Moved ${moving.name}` : `Moved ${moving.name} to ${group.title}`);
                  endDrag(dnd);
                }}>
                <td className="name"><div className="nm">
                  {!ro && <button className="grip" draggable={dnd.canReorderItems} aria-disabled={!dnd.canReorderItems} aria-label={`Drag to reorder ${item.name}`} title={dnd.canReorderItems ? 'Drag to reorder' : REASON}
                    onDragStart={(e) => { if (!dnd.canReorderItems) { e.preventDefault(); return; } startDrag(e, { kind: 'item', id: item.id }, dnd, 'tr'); }} onDragEnd={() => endDrag(dnd)}><Icon name="grip" /></button>}
                  {kidsAll.length > 0 && <button className="chev subchev" aria-expanded={isOpen} aria-label={`${isOpen ? 'Hide' : 'Show'} subitems of ${item.name}`} onClick={() => subs.toggle(item.id)}><Icon name="chev" /></button>}
                  <NameCell value={item.name} onSave={(v) => store.renameItem(item.id, v)} ro={ro} />
                  {kidsAll.length > 0 && <span className="subcount num" title={done === null ? `${kidsAll.length} subitems` : `${done} of ${kidsAll.length} subitems done`}><span aria-hidden="true">{done === null ? kidsAll.length : `${done}/${kidsAll.length}`}</span><span className="sr-only">{done === null ? `${kidsAll.length} subitems` : `${done} of ${kidsAll.length} subitems done`}</span></span>}
                  <button className="openbtn" onClick={() => onOpen(item.id)} aria-label={`Open ${item.name}`}>Open</button></div></td>
                {cols.map((c) => <td key={c.id} className={c.type === 'numbers' ? 'right' : undefined}><Cell col={c} item={item} s={s} /></td>)}
                <td>
                  {!ro && <Popover label={`${item.name} actions`} align="right"
                    trigger={({ toggle, ref, open }) => (
                      <button ref={ref} className="btn ghost sm" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={`Actions for ${item.name}`}><Icon name="more" /></button>
                    )}>
                    {(close) => {
                      const up = stepTarget(ordered, item.id, -1), down = stepTarget(ordered, item.id, 1);
                      const can = dnd.canReorderItems;
                      return (
                        <>
                          <button role="menuitem" className="opt" onClick={() => { subs.open(item.id); close(); }}>Add subitem</button>
                          <button role="menuitem" className="opt" disabled={!can || up === undefined} title={can ? undefined : REASON}
                            onClick={() => { store.moveItem(item.id, group.id, up ?? null); dnd.announce(`Moved ${item.name} up`); close(); }}>Move up</button>
                          <button role="menuitem" className="opt" disabled={!can || down === undefined} title={can ? undefined : REASON}
                            onClick={() => { store.moveItem(item.id, group.id, down ?? null); dnd.announce(`Moved ${item.name} down`); close(); }}>Move down</button>
                          {can && groups.filter((g) => g.id !== group.id).length > 0 && <div className="menuhead">Move to group</div>}
                          {can && groups.filter((g) => g.id !== group.id).map((g) => (
                            <button key={g.id} role="menuitem" className="opt" onClick={() => { store.moveItem(item.id, g.id, null); dnd.announce(`Moved ${item.name} to ${g.title}`); close(); }}>{g.title}</button>
                          ))}
                          {!can && <div className="menuhead">{REASON}</div>}
                          <button role="menuitem" className="opt" onClick={() => { store.archiveItem(item.id); close(); }}><Icon name="trash" /> {kidsAll.length > 0 ? `Delete item and its ${kidsAll.length} ${kidsAll.length === 1 ? 'subitem' : 'subitems'}` : 'Delete item'}</button>
                        </>
                      );
                    }}
                  </Popover>}
                </td>
              </tr>
              {isOpen && shownKids.map((k) => <SubRow key={k.id} item={k} siblings={kidsAll} cols={cols} s={s} ro={ro} canOrder={dnd.canReorderItems} onOpen={onOpen} dnd={dnd} />)}
              {isOpen && !ro && !filtering && <AddSubRow parent={item} span={span} subs={subs} />}
              </Fragment>
              );
            })}
            {virtual ? (
              <tr className="addrow"><td colSpan={span} style={{ paddingLeft: 'var(--space-6)' }}>Clear the grouping to add or move items.</td></tr>
            ) : <AddItemRow boardId={boardId} groupId={group.id} span={span} ro={ro} />}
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
  const [drag, setDrag] = useState<Drag>(null);
  const [hint, setHint] = useState<Hint>(null);
  const [msg, setMsg] = useState('');
  const [expanded, setExpanded] = useState<Set<string>>(new Set());
  const [focusFor, setFocusFor] = useState<string | null>(null);
  const subs: Subs = {
    expanded, focusFor, clearFocus: () => setFocusFor(null),
    toggle: (id) => setExpanded((e) => { const n = new Set(e); if (n.has(id)) n.delete(id); else n.add(id); return n; }),
    open: (id) => { setExpanded((e) => new Set(e).add(id)); setFocusFor(id); },
  };
  const vgroups = useMemo(() => (view.groupBy ? groupItems(applyView(s.items.filter((i) => i.boardId === boardId), s, cols, view), s, cols, view.groupBy) : null), [s, boardId, cols, view]);
  const dnd: Dnd = { drag, setDrag, hint, setHint, announce: setMsg, canReorderItems: !view.sortColId && activeFilterCount(view) === 0 && !view.groupBy };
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
        <div className="sr-only" role="status" aria-live="polite">{msg}</div>
        {groups.length === 0 && (
          <div className="empty card">
            <h2>No groups yet</h2>
            <p>Add a group, then drop your first item in it.</p>
          </div>
        )}
        {vgroups ? (vgroups.length === 0
          ? <div className="empty card"><h2>Nothing to show</h2><p>No items match your filters.</p></div>
          : vgroups.map((v) => <GroupBlock key={v.key} group={groups[0]} virtual={v} groups={groups} cols={cols} s={s} boardId={boardId} view={view} onOpen={onOpen} dnd={dnd} subs={subs} />))
          : groups.map((g) => <GroupBlock key={g.id} group={g} groups={groups} cols={cols} s={s} boardId={boardId} view={view} onOpen={onOpen} dnd={dnd} subs={subs} />)}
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
