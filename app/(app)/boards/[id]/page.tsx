'use client';
import { use } from 'react';
import Link from 'next/link';
import { BoardTable } from '@/components/BoardTable';
import { Icon } from '@/components/Icon';
import { useStore } from '@/lib/store';

export default function BoardPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const s = useStore();
  const board = s.boards.find((b) => b.id === id);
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
        <span className="crumb">{s.workspaces[0]?.name}</span><span className="crumb">/</span><span style={{ fontWeight: 500 }}>{board.name}</span>
        <span className="spacer" />
        <button className="btn" disabled title="Sharing arrives in a later pass"><Icon name="share" /> Share</button>
      </header>
      <div className="boardhead">
        <h1 style={{ margin: 0, fontSize: 'var(--text-xl-size)', lineHeight: '34px', letterSpacing: '-.02em', fontWeight: 600 }}>{board.name}</h1>
        {board.description && <div className="sub">{board.description}</div>}
      </div>
      <div className="tabs" role="tablist" aria-label="Views">
        <button className="tab" role="tab" aria-selected="true"><Icon name="table" /> Table</button>
        <button className="tab" role="tab" aria-selected="false" aria-disabled="true" title="Coming soon"><Icon name="kanban" /> Board</button>
        <button className="tab" role="tab" aria-selected="false" aria-disabled="true" title="Coming soon"><Icon name="calendar" /> Calendar</button>
        <button className="tab" role="tab" aria-selected="false" aria-disabled="true" title="Coming soon"><Icon name="timeline" /> Timeline</button>
      </div>
      <BoardTable boardId={board.id} s={s} />
    </>
  );
}
