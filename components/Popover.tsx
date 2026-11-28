'use client';
import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Small accessible popover. The menu is rendered in document.body (a portal) so scrolling tables,
// sticky columns and overflow clipping can never hide or move it. Esc closes and returns focus,
// a click outside closes, and it follows its trigger when the page or table scrolls.
export function Popover({
  trigger, children, align = 'left', label, kind = 'menu',
}: {
  trigger: (p: { open: boolean; toggle: () => void; ref: React.RefObject<HTMLButtonElement | null> }) => ReactNode;
  children: (close: () => void) => ReactNode;
  align?: 'left' | 'right';
  label: string;
  kind?: 'menu' | 'dialog';          // 'dialog' for panels that hold form fields, 'menu' for lists of choices
}) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<React.CSSProperties>({});
  const wrap = useRef<HTMLDivElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  // Place the panel under its button, but never off the screen: shifted in from the edges, or flipped above when
  // there is no room below. Measured after render and before paint, so it does not jump.
  const reposition = () => {
    if (!wrap.current) return;
    const r = wrap.current.getBoundingClientRect();
    const w = menu.current?.offsetWidth ?? 0, h = menu.current?.offsetHeight ?? 0, gap = 4, edge = 8;
    let left = align === 'right' ? r.right - w : r.left;
    left = Math.max(edge, Math.min(left, window.innerWidth - w - edge));
    let top = r.bottom + gap;
    if (h && top + h > window.innerHeight - edge && r.top - h - gap >= edge) top = r.top - h - gap;
    setPos((p) => (p.top === top && p.left === left ? p : { top, left }));
  };
  useLayoutEffect(() => { if (open) reposition(); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps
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
    if (open) menu.current?.querySelector<HTMLElement>('[role="menuitemradio"],[role="menuitemcheckbox"],[role="menuitem"],input,textarea')?.focus({ preventScroll: true });
  }, [open]);
  return (
    <div className="popwrap" ref={wrap}>
      {trigger({ open, toggle: () => { if (!open) reposition(); setOpen((o) => !o); }, ref: btn })}
      {open && createPortal(
        <div className="pop" ref={menu} style={pos} role={kind === 'dialog' ? 'dialog' : 'menu'} aria-label={label}
          onKeyDown={(e) => {
            if (kind === 'dialog') return;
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
