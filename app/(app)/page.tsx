'use client';
import Link from 'next/link';
import { useStore } from '@/lib/store';

export default function Home() {
  const s = useStore();
  const me = s.users.find((u) => u.id === s.currentUserId);
  return (
    <div className="page">
      <h1>Good to see you, {me?.name.split(' ')[0]}</h1>
      <p className="sub">Here is what is on your boards.</p>
      {s.boards.filter((b) => b.workspaceId === s.currentWorkspaceId).length === 0 ? (
        <div className="empty card"><h2>No boards yet</h2><p>Use the plus next to your workspace name to make your first one.</p></div>
      ) : (
        <div className="grid">
          {s.boards.filter((b) => b.workspaceId === s.currentWorkspaceId).map((b) => {
            const n = s.items.filter((i) => i.boardId === b.id && !i.parentId).length;
            return (
              <Link key={b.id} href={`/boards/${b.id}`} className={`bcard tone-${b.tone}`}>
                <span className="dot" /><b>{b.name}</b>
                <small>{b.description || 'No description yet'}</small>
                <small className="num">{n} {n === 1 ? 'item' : 'items'}</small>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
