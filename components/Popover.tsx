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
  const wrap = useRef<HTMLDivElement>(null);
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!wrap.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('mousedown', onDown); document.removeEventListener('keydown', onKey); };
  }, [open]);
  useEffect(() => {
    if (open) wrap.current?.querySelector<HTMLElement>('[role="menuitemradio"],[role="menuitemcheckbox"],[role="menuitem"]')?.focus();
  }, [open]);
  return (
    <div className="popwrap" ref={wrap}>
      {trigger({ open, toggle: () => setOpen((o) => !o), ref: btn })}
      {open && (
        <div className={`pop${align === 'right' ? ' rt' : ''}`} role="menu" aria-label={label}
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
