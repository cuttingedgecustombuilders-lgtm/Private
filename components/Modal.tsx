'use client';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

// Centered dialog: focus moves in, Tab is trapped, Esc and the scrim close it, focus returns after.
export function Modal({ title, onClose, children, wide }: { title: string; onClose: () => void; children: ReactNode; wide?: boolean }) {
  const box = useRef<HTMLDivElement>(null);
  const prev = useRef<Element | null>(null);
  const closeRef = useRef(onClose);               // the latest onClose, without re-running the effect below on every keystroke
  closeRef.current = onClose;
  useEffect(() => {
    prev.current = document.activeElement;
    const focusables = () => Array.from(box.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea,[href],[tabindex="0"]') ?? []);
    (box.current?.querySelector<HTMLElement>('[data-autofocus]') ?? focusables()[0])?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !document.querySelector('.pop')) { closeRef.current(); return; }
      if (e.key !== 'Tab') return;
      const f = focusables(); if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { last.focus(); e.preventDefault(); }
      else if (!e.shiftKey && document.activeElement === last) { first.focus(); e.preventDefault(); }
    };
    document.addEventListener('keydown', onKey);
    return () => { document.removeEventListener('keydown', onKey); (prev.current as HTMLElement | null)?.focus?.(); };
  }, []);
  // Rendered in document.body: a dialog opened from the sidebar (or anywhere inside a sticky or positioned box)
  // would otherwise sit underneath the page content, which is a separate stacking layer.
  return createPortal(
    <>
      <div className="scrim" onClick={onClose} aria-hidden="true" />
      <div className={`modal${wide ? ' wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} ref={box}>
        <header className="modalhead">
          <h2>{title}</h2>
          <button className="btn ghost sm" onClick={onClose} aria-label={`Close ${title}`}><span aria-hidden="true">✕</span></button>
        </header>
        <div className="modalbody">{children}</div>
      </div>
    </>,
    document.body,
  );
}
