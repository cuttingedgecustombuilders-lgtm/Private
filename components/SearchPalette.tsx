'use client';
import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useRouter } from 'next/navigation';
import { Icon } from './Icon';
import { useStore } from '@/lib/store';
import { search, segments, type Hit } from '@/lib/search';

export const OPEN_SEARCH = 'wh:open-search';

function Mark({ text, q }: { text: string; q: string }) {
  return <>{segments(text, q).map((p, i) => (p.hit ? <mark key={i}>{p.text}</mark> : <span key={i}>{p.text}</span>))}</>;
}

// Ctrl/Cmd+K (or the Search button) opens a box that finds boards, items and subitems across every workspace.
export function SearchPalette() {
  const s = useStore();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const prev = useRef<Element | null>(null);

  useEffect(() => {
    const show = () => { prev.current = document.activeElement; setQ(''); setActive(0); setOpen(true); };
    const onKey = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); open ? setOpen(false) : show(); } };
    document.addEventListener('keydown', onKey);
    window.addEventListener(OPEN_SEARCH, show);
    return () => { document.removeEventListener('keydown', onKey); window.removeEventListener(OPEN_SEARCH, show); };
  }, [open]);
  useEffect(() => { if (open) input.current?.focus(); }, [open]);

  const res = useMemo(() => (open ? search(s, q) : { boards: [], items: [] }), [s, q, open]);
  const flat: Hit[] = [...res.boards, ...res.items];
  const close = () => { setOpen(false); (prev.current as HTMLElement | null)?.focus?.(); };
  const go = (h: Hit) => { setOpen(false); router.push(h.kind === 'board' ? `/boards/${h.boardId}` : `/boards/${h.boardId}?item=${h.id}`); };

  if (!open) return null;
  const opt = (h: Hit, i: number) => (
    <li key={h.kind + h.id} id={`sr-${i}`} role="option" aria-selected={i === active} className={`sropt${i === active ? ' on' : ''}`}
      onMouseMove={() => setActive(i)} onClick={() => go(h)}>
      <span className="srt"><Mark text={h.title} q={q} /></span>
      <span className="src">{h.context}{h.matchedIn ? ` · matched in ${h.matchedIn}` : ''}</span>
    </li>
  );
  return createPortal(
    <>
      <div className="scrim" onClick={close} aria-hidden="true" />
      <div className="modal palette" role="dialog" aria-modal="true" aria-label="Search">
        <div className="srbox">
          <Icon name="search" />
          <input ref={input} role="combobox" aria-expanded="true" aria-controls="sr-list" aria-autocomplete="list" aria-label="Search boards and items"
            aria-activedescendant={flat.length ? `sr-${active}` : undefined} placeholder="Search boards, items and subitems" value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0); }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') { e.preventDefault(); close(); }
              else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, flat.length - 1)); }
              else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)); }
              else if (e.key === 'Enter' && flat[active]) { e.preventDefault(); go(flat[active]); }
              else if (e.key === 'Tab') e.preventDefault();
            }} />
        </div>
        <ul id="sr-list" role="listbox" aria-label="Results" className="srlist">
          {res.boards.length > 0 && <li role="presentation" className="srhead">Boards</li>}
          {res.boards.map((h, i) => opt(h, i))}
          {res.items.length > 0 && <li role="presentation" className="srhead">Items</li>}
          {res.items.map((h, i) => opt(h, res.boards.length + i))}
        </ul>
        <p className="srnote" role="status">{!q.trim() ? 'Type to search every board.' : flat.length === 0 ? `No results for “${q.trim()}”.` : `${flat.length} ${flat.length === 1 ? 'result' : 'results'}`}</p>
      </div>
    </>,
    document.body,
  );
}
