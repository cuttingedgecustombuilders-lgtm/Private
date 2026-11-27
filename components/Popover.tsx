'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Small accessible popover. The menu is rendered in document.body (a portal) so scrolling tables,
// sticky columns and overflow clipping can never hide or move it. Esc closes and returns focus,
// a click outside closes, and it follows its trigger when the page or table scrolls.
export function Popover({
  trigger, children, align = 'left', label,
}: {
  trigger: (p: { open: boolean; toggle: () => void; ref: React.RefObject<HTMLButtonElement | null> }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  label: string;
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const reposition = () => {
    if (!wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    setPos(align === 'right' ? { top: r.bottom + 4, right: window.innerWidth - r.right } : { top: r.bottom + 4, left: r.left });
  };
  useEffect(() => {
    if (!open) return;
    const inside = (t: EventTarget | null) => t instanceof Node && (wrap.current?.contains(t) || menu.current?.contains(t));
    const onDown = (e: MouseEvent) => { if (!inside(e.target)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    const onScroll = (e: Event) => { if (menu.current && e.target instanceof Node && menu.current.contains(e.target)) return; reposition(); };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onScroll); document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open, align]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (open) menu.current?.querySelector<HTMLElement>('[role="menuitemradio"],[role="menuitemcheckbox"],[role="menuitem"],input')?.focus({ preventScroll: true });
  }, [open]);
  return (
    <div className="popwrap" ref={wrap}>
      {trigger({ open, toggle: () => { if (!open) reposition(); setOpen((o) => !o); }, ref: btn })}
      {open && createPortal(
        <div className="pop" ref={menu} style={pos} role="menu" aria-label={label}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            const items = Array.from(menu.current?.querySelectorAll<HTMLElement>('[role^="menuitem"]') ?? []);
            const i = items.indexOf(document.activeElement as HTMLElement);
            items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
            e.preventDefault();
          }}>
          {children(() => { setOpen(false); btn.current?.focus(); })}
        </div>,
        document.body,
      )}
    </div>
  );
}
