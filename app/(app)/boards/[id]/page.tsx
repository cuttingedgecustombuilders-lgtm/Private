'use client';
import { use, useEffect, useState } from 'react';
import Link from 'next/link';
import { BoardTable } from '@/components/BoardTable';
import { FilterBar } from '@/components/FilterBar';
import { AutomationsPanel } from '@/components/AutomationsPanel';
import { SharePanel } from '@/components/SharePanel';
import { ItemPanel } from '@/components/ItemPanel';
import { Kanban } from '@/components/Kanban';
import { Calendar } from '@/components/Calendar';
import { emptyView, type ViewSettings } from '@/lib/view';
import { Icon } from '@/components/Icon';
import { useStore } from '@/lib/store';

export default function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const s = useStore();
  const board = s.boards.find((b) => b.id === id);
  const [tab, setTab] = useState<'table' | 'kanban' | 'calendar'>('table');
  const [view, setView] = useState<ViewSettings>(emptyView);
  const [openId, setOpenId] = useState<string | null>(null);
  const [dialog, setDialog] = useState<null | 'share' | 'automations'>(null);
  useEffect(() => { const q = new URLSearchParams(window.location.search).get('item'); if (q) setOpenId(q); }, [id]);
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
        <span className="crumb hide-sm">{s.workspaces[0]?.name}</span><span className="crumb hide-sm">/</span><span className="crumbname">{board.name}</span>
        <span className="spacer" />
        <button className="btn" onClick={() => setDialog('automations')}><Icon name="bell" /> Automate{s.automations.filter((a) => a.boardId === board.id && a.enabled).length > 0 && <span className="ct2 num">{s.automations.filter((a) => a.boardId === board.id && a.enabled).length}</span>}</button>
        <button className="btn" onClick={() => setDialog('share')}><Icon name="share" /> Share</button>
      </header>
      <div className="boardhead">
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl-size)', lineHeight: '34px', letterSpacing: '-.02em', fontWeight: 600 }}>{board.name}</h1>
        {board.description && <div className="sub">{board.description}</div>}
      </div>
      <div className="tabs" role="tablist" aria-label="Views">
        {([['table', 'table', 'Table'], ['kanban', 'kanban', 'Board'], ['calendar', 'calendar', 'Calendar']] as const).map(([k, icon, label]) => (
          <button key={k} className="tab" role="tab" aria-selected={tab === k} onClick={() => setTab(k)}><Icon name={icon} /> {label}</button>
        ))}
        <button className="tab" role="tab" aria-selected="false" aria-disabled="true" title="Coming soon"><Icon name="timeline" /> Timeline</button>
      </div>
      {(() => {
        const cols = s.columns.filter((c) => c.boardId === board.id).sort((a, b) => a.position - b.position);
        const tools = <FilterBar s={s} cols={cols} view={view} onChange={setView} />;
        if (tab === 'table') return <BoardTable boardId={board.id} s={s} view={view} onOpen={setOpenId} tools={tools} />;
        return (
          <>
            <div className="toolbar">{tools}</div>
            {tab === 'kanban' ? <Kanban boardId={board.id} s={s} view={view} onOpen={setOpenId} /> : <Calendar boardId={board.id} s={s} view={view} onOpen={setOpenId} />}
          </>
        );
      })()}
      {dialog === 'share' && <SharePanel s={s} onClose={() => setDialog(null)} />}
      {dialog === 'automations' && <AutomationsPanel boardId={board.id} s={s} onClose={() => setDialog(null)} />}
      {openId && <ItemPanel itemId={openId} s={s} onClose={() => setOpenId(null)} />}
    </>
  );
}
