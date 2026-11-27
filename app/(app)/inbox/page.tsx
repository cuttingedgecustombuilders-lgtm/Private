'use client';
import { useRouter } from 'next/navigation';
import { useStore, markNotificationsRead } from '@/lib/store';
import { Icon } from '@/components/Icon';

function ago(iso: string) {
  const mins = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return `${Math.max(mins, 1)}m ago`;
  const h = Math.round(mins / 60);
  if (h < 24) return `${h}h ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
const KIND_ICON = { mention: 'text', assigned: 'user', automation: 'bell' } as const;

export default function Inbox() {
  const s = useStore();
  const router = useRouter();
  const mine = s.notifications.filter((n) => n.userId === s.currentUserId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const unread = mine.filter((n) => !n.readAt);
  return (
    <div className="page" style={{ maxWidth: 720 }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
        <h1 style={{ flex: 1 }}>Inbox</h1>
        <button className="btn" disabled={unread.length === 0} onClick={() => markNotificationsRead(unread.map((n) => n.id))}>Mark all as read</button>
      </div>
      <p className="sub" aria-live="polite">{unread.length === 0 ? "You're all caught up." : `${unread.length} unread`}</p>
      {mine.length === 0 ? (
        <div className="empty card" style={{ marginTop: 'var(--space-7)' }}>
          <h2>Nothing here yet</h2>
          <p>When someone mentions you or hands you work, it will show up here.</p>
        </div>
      ) : (
        <ul className="inbox card" style={{ marginTop: 'var(--space-7)' }}>
          {mine.map((n) => {
            const actor = s.users.find((u) => u.id === n.actorId);
            const board = s.boards.find((b) => b.id === n.boardId);
            return (
              <li key={n.id}>
                <button className={`nrow${n.readAt ? '' : ' unread'}`} onClick={async () => { await markNotificationsRead([n.id]); router.push(`/boards/${n.boardId}?item=${n.itemId}`); }}>
                  {actor ? <span className={`av tone-${actor.tone}`} style={{ marginLeft: 0, width: 32, height: 32 }}>{actor.initials}</span>
                    : <span className="av more" style={{ marginLeft: 0, width: 32, height: 32 }}><Icon name={KIND_ICON[n.kind]} /></span>}
                  <span style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
                    <span>{actor ? <b>{actor.name}</b> : null} {n.text}</span>
                    <small style={{ display: 'block', color: 'var(--color-text-subtle)' }}>{board?.name} · {ago(n.createdAt)}</small>
                  </span>
                  {!n.readAt && <span className="unreaddot" aria-label="Unread" />}
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
