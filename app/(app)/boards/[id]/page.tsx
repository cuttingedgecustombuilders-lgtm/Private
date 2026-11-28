'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { BoardTable } from '@/components/BoardTable';
import { FilterBar } from '@/components/FilterBar';
import { AutomationsPanel } from '@/components/AutomationsPanel';
import { FormPanel } from '@/components/FormPanel';
import { SharePanel } from '@/components/SharePanel';
import { ItemPanel } from '@/components/ItemPanel';
import { Kanban } from '@/components/Kanban';
import { Calendar } from '@/components/Calendar';
import { Timeline } from '@/components/Timeline';
import { emptyView, type ViewSettings } from '@/lib/view';
import { canEdit, OFFICE } from '@/lib/store';
import * as store from '@/lib/store';
import { Popover } from '@/components/Popover';
import { boardCsv, csvFileName } from '@/lib/csv';
import { Icon } from '@/components/Icon';
import { useStore } from '@/lib/store';

export default function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const s = useStore();
  const board = s.boards.find((b) => b.id === id);
  const [tab, setTab] = useState<'table' | 'kanban' | 'calendar' | 'timeline'>('table');
  const [view, setView] = useState<ViewSettings>(emptyView);
  const [openId, setOpenId] = useState<string | null>(null);
  const [activeViewId, setActiveViewId] = useState<string | null>(null);
  // opening a board that lives in another workspace (from the inbox, a link) switches to that workspace
  const boardWs = s.boards.find((b) => b.id === id)?.workspaceId;
  useEffect(() => { if (boardWs) store.switchWorkspace(boardWs); }, [boardWs]);
  // a different board starts with a clean search, filters and open item
  useEffect(() => { setView(emptyView); setActiveViewId(null); setOpenId(null); setTab('table'); }, [id]);
  const [note, setNote] = useState('');
  const exportCsv = () => {
    if (!board) return;
    const blob = new Blob([boardCsv(s, board.id)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = csvFileName(board.name); document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setNote(`Exported ${s.items.filter((i) => i.boardId === board.id).length} items to ${a.download}`);
  };
  const labelIds = s.columns.filter((c) => c.boardId === id && c.type === 'status').flatMap((c) => (c.settings.labels ?? []).map((l) => l.id)).join(',');
  useEffect(() => { const known = new Set(labelIds.split(',')); setView((v) => (v.statusIds.every((x) => known.has(x)) ? v : { ...v, statusIds: v.statusIds.filter((x) => known.has(x)) })); }, [labelIds]);
  const [dialog, setDialog] = useState<null | 'share' | 'automations' | 'form'>(null);
  const itemParam = useSearchParams().get('item');
  useEffect(() => { if (itemParam) setOpenId(itemParam); }, [id, itemParam]);
  if (!board) {
    return (
      <div className="page"><div className="empty card">
        <h2>That board isn&apos;t here</h2>
        <p>It may have been moved or you may not have access.</p>
        <Link className="btn primary" href="/">Back home</Link>
      </div></div>
    );
  }
  return (
    <>
      <header className="top">
        <span className="crumb hide-sm">{s.workspaces.find((w) => w.id === board.workspaceId)?.name}</span><span className="crumb hide-sm">/</span><span className="crumbname">{board.name}</span>
        <span className="spacer" />
        {(
          <Popover label="Board menu" align="right"
            trigger={({ toggle, ref, open }) => <button ref={ref} className="btn ghost" onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label="Board menu"><Icon name="more" /></button>}>
            {(close) => (
              <>
                <button role="menuitem" className="opt" onClick={() => { exportCsv(); close(); }}>Export to CSV</button>
                {canEdit(s) && s.workspaces.length > 1 && <div className="menuhead">Move to workspace</div>}
                {canEdit(s) && s.workspaces.length > 1 && s.workspaces.map((w) => (
                  <button key={w.id} role="menuitemradio" aria-checked={w.id === board.workspaceId} className="opt" disabled={w.id === board.workspaceId}
                    onClick={() => { store.moveBoard(board.id, w.id); close(); }}>{w.name} {w.id === board.workspaceId && <span className="tick"><Icon name="check" /></span>}</button>
                ))}
              </>
            )}
          </Popover>
        )}
        <button className="btn" disabled={!canEdit(s)} onClick={() => setDialog('automations')}><Icon name="bell" /> <span className="lbl">Automate</span>{s.automations.filter((a) => a.boardId === board.id && a.enabled).length > 0 && <span className="ct2 num">{s.automations.filter((a) => a.boardId === board.id && a.enabled).length}</span>}</button>
        {!OFFICE && <button className="btn" disabled={!canEdit(s)} onClick={() => setDialog('form')}><Icon name="text" /> <span className="lbl">Form</span></button>}
        {!OFFICE && <button className="btn" onClick={() => setDialog('share')}><Icon name="share" /> <span className="lbl">Share</span></button>}
      </header>
      <div className="sr-only" role="status" aria-live="polite">{note}</div>
      {!canEdit(s) && <p className="banner" role="status">You have view-only access to this workspace. You can look around, filter and read, but not change anything.</p>}
      <div className="boardhead">
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl-size)', lineHeight: '34px', letterSpacing: '-.02em', fontWeight: 600 }}>{board.name}</h1>
        {board.description && <div className="sub">{board.description}</div>}
      </div>
      <div className="tabs" role="tablist" aria-label="Views">
        {([['table', 'table', 'Table'], ['kanban', 'kanban', 'Board'], ['calendar', 'calendar', 'Calendar'], ['timeline', 'timeline', 'Timeline']] as const).map(([k, icon, label]) => (
          <button key={k} className="tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon name={icon} /> {label}</button>
        ))}
      </div>
      {(() => {
        const cols = s.columns.filter((c) => c.boardId === board.id).sort((a, b) => a.position - b.position);
        const tools = <FilterBar s={s} cols={cols} view={view} onChange={setView} boardId={board.id} showGroup={tab === 'table'} activeViewId={activeViewId} setActiveViewId={setActiveViewId} />;
        if (tab === 'table') return <BoardTable boardId={board.id} s={s} view={view} onOpen={setOpenId} tools={tools} />;
        return (
          <>
            <div className="toolbar">{tools}</div>
            {tab === 'kanban' ? <Kanban boardId={board.id} s={s} view={view} onOpen={setOpenId} /> : tab === 'calendar' ? <Calendar boardId={board.id} s={s} view={view} onOpen={setOpenId} /> : <Timeline boardId={board.id} s={s} view={view} onOpen={setOpenId} />}
          </>
        );
      })()}
      {dialog === 'form' && <FormPanel boardId={board.id} s={s} onClose={() => setDialog(null)} />}
      {dialog === 'share' && <SharePanel s={s} onClose={() => setDialog(null)} />}
      {dialog === 'automations' && <AutomationsPanel boardId={board.id} s={s} onClose={() => setDialog(null)} />}
      {openId && <ItemPanel itemId={openId} s={s} onClose={() => setOpenId(null)} onOpen={setOpenId} />}
    </>
  );
}
