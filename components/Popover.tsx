'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';

// Small accessible popover: Esc closes and returns focus, click outside closes.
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
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    const startY = window.scrollY;
    const onScroll = (e: Event) => {
      if (e.target instanceof Node && wrap.current?.contains(e.target)) return;
      if (e.target === document && Math.abs(window.scrollY - startY) < 4) return; // focus nudges, not a real scroll
      setOpen(false);
    };
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onScroll);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('scroll', onScroll, true); window.removeEventListener('resize', onScroll); document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  useEffect(() => {
    if (open) wrap.current?.querySelector<HTMLElement>('[role="menuitemradio"],[role="menuitemcheckbox"],[role="menuitem"],input')?.focus({ preventScroll: true });
  }, [open]);
  return (
    <div className="popwrap" ref={wrap}>
      {trigger({
        open,
        toggle: () => {
          if (!open && wrap.current) {
            // fixed positioning so the menu is never clipped by a scrolling table
            const r = wrap.current.getBoundingClientRect();
            setPos(align === 'right' ? { top: r.bottom + 4, right: window.innerWidth - r.right } : { top: r.bottom + 4, left: r.left });
          }
          setOpen((o) => !o);
        },
        ref: btn,
      })}
      {open && (
        <div className="pop" style={pos} role="menu" aria-label={label}
          onKeyDown={(e) => {
            if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
            const items = Array.from(wrap.current?.querySelectorAll<HTMLElement>('.pop [role^="menuitem"]') ?? []);
            const i = items.indexOf(document.activeElement as HTMLElement);
            items[(i + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
            e.preventDefault();
          }}>
          {children(() => { setOpen(false); btn.current?.focus(); })}
        </div>
      )}
    </div>
  );
}
