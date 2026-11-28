'use client';
import { Icon } from './Icon';
import { Popover } from './Popover';
import { activeFilterCount, emptyView, type ViewSettings } from '@/lib/view';
import { ViewsMenu } from './ViewsMenu';
import type { Column, State } from '@/lib/types';

const toggle = (arr: string[], id: string) => (arr.includes(id) ? arr.filter((x) => x !== id) : [...arr, id]);

export function FilterBar({ s, cols, view, onChange, boardId, showGroup, activeViewId, setActiveViewId }: {
  s: State; cols: Column[]; view: ViewSettings; onChange: (v: ViewSettings) => void;
  boardId: string; showGroup: boolean; activeViewId: string | null; setActiveViewId: (id: string | null) => void;
}) {
  const statusCol = cols.find((c) => c.type === 'status');
  const n = activeFilterCount(view);
  const sortCol = cols.find((c) => c.id === view.sortColId);
  const groupable = cols.filter((c) => c.type === 'status' || c.type === 'people' || c.type === 'date');
  const groupCol = groupable.find((c) => c.id === view.groupBy);
  return (
    <>
      <div className="searchbox">
        <Icon name="search" />
        <label className="sr-only" htmlFor="board-search">Search items on this board</label>
        <input id="board-search" placeholder="Search this board" value={view.search} onChange={(e) => onChange({ ...view, search: e.target.value })} />
      </div>
      <Popover label="Filter"
        trigger={({ toggle: t, ref, open }) => (
          <button ref={ref} className={`chip${n > 0 ? ' on' : ''}`} onClick={t} aria-haspopup="menu" aria-expanded={open}>
            <Icon name="filter" /> Filter{n > 0 ? ` · ${n}` : ''}
          </button>
        )}>
        {() => (
          <>
            {statusCol && (
              <>
                <div className="menuhead">{statusCol.title}</div>
                {statusCol.settings.labels?.map((l) => (
                  <button key={l.id} role="menuitemcheckbox" aria-checked={view.statusIds.includes(l.id)} className={`opt tone-${l.tone}`}
                    onClick={() => onChange({ ...view, statusIds: toggle(view.statusIds, l.id) })}>
                    <span className="dot" /> {l.name}
                    {view.statusIds.includes(l.id) && <span className="tick"><Icon name="check" /></span>}
                  </button>
                ))}
              </>
            )}
            <div className="menuhead">Person</div>
            {s.users.map((u) => (
              <button key={u.id} role="menuitemcheckbox" aria-checked={view.personIds.includes(u.id)} className="opt"
                onClick={() => onChange({ ...view, personIds: toggle(view.personIds, u.id) })}>
                <span className={`av tone-${u.tone}`} style={{ marginLeft: 0 }}>{u.initials}</span> {u.name}
                {view.personIds.includes(u.id) && <span className="tick"><Icon name="check" /></span>}
              </button>
            ))}
          </>
        )}
      </Popover>
      <Popover label="Sort"
        trigger={({ toggle: t, ref, open }) => (
          <button ref={ref} className={`chip${sortCol ? ' on' : ''}`} onClick={t} aria-haspopup="menu" aria-expanded={open}>
            <Icon name="sort" /> {sortCol ? `Sort · ${sortCol.title} ${view.sortDir === 'asc' ? '↑' : '↓'}` : 'Sort'}
          </button>
        )}>
        {(close) => (
          <>
            <div className="menuhead">Sort by</div>
            {cols.map((c) => (
              <button key={c.id} role="menuitemradio" aria-checked={view.sortColId === c.id} className="opt"
                onClick={() => { onChange({ ...view, sortColId: c.id }); close(); }}>
                {c.title} {view.sortColId === c.id && <span className="tick"><Icon name="check" /></span>}
              </button>
            ))}
            <div className="menuhead">Direction</div>
            <button role="menuitemradio" aria-checked={view.sortDir === 'asc'} className="opt" onClick={() => onChange({ ...view, sortDir: 'asc' })}>Ascending</button>
            <button role="menuitemradio" aria-checked={view.sortDir === 'desc'} className="opt" onClick={() => onChange({ ...view, sortDir: 'desc' })}>Descending</button>
            {sortCol && <button role="menuitem" className="opt" onClick={() => { onChange({ ...view, sortColId: null }); close(); }}>Remove sort</button>}
          </>
        )}
      </Popover>
      {showGroup && (
        <Popover label="Group by"
          trigger={({ toggle: t, ref, open }) => (
            <button ref={ref} className={`chip${groupCol ? ' on' : ''}`} onClick={t} aria-haspopup="menu" aria-expanded={open}>
              <Icon name="table" /> {groupCol ? `Group · ${groupCol.title}` : 'Group'}
            </button>
          )}>
          {(close) => (
            <>
              <div className="menuhead">Group items by</div>
              <button role="menuitemradio" aria-checked={!groupCol} className="opt" onClick={() => { onChange({ ...view, groupBy: null }); close(); }}>The board&apos;s own groups {!groupCol && <span className="tick"><Icon name="check" /></span>}</button>
              {groupable.map((c) => (
                <button key={c.id} role="menuitemradio" aria-checked={view.groupBy === c.id} className="opt" onClick={() => { onChange({ ...view, groupBy: c.id }); close(); }}>
                  {c.title} {view.groupBy === c.id && <span className="tick"><Icon name="check" /></span>}
                </button>
              ))}
            </>
          )}
        </Popover>
      )}
      <ViewsMenu boardId={boardId} s={s} view={view} setView={onChange} activeId={activeViewId} setActiveId={setActiveViewId} />
      {(n > 0 || sortCol || groupCol) && <button className="chip" onClick={() => { onChange(emptyView); setActiveViewId(null); }}>Clear all</button>}
    </>
  );
}
