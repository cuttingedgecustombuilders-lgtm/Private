'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Sidebar } from './Sidebar';
import { SearchPalette } from './SearchPalette';
import { OfficeAuth } from './OfficeAuth';
import { OFFICE, useOfficeStatus } from '@/lib/store';

// On wide screens the sidebar sits beside the page. On a phone it becomes a drawer opened from a bar at the top.
export function AppShell({ children }: { children: React.ReactNode }) {
  const [open, setOpen] = useState(false);
  const office = useOfficeStatus();
  const path = usePathname();
  const btn = useRef<HTMLButtonElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' && !document.querySelector('.pop, .modal')) { setOpen(false); btn.current?.focus(); } };
    document.addEventListener('keydown', onKey);
    document.querySelector<HTMLElement>('#sidebar a, #sidebar button')?.focus();
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);
  if (OFFICE && office.phase !== 'ready') return <OfficeAuth />;
  return (
    <div className="app">
      <div className="mbar">
        <button ref={btn} className="btn ghost" aria-label="Menu" aria-expanded={open} aria-controls="sidebar" onClick={() => setOpen((o) => !o)}><Icon name="table" /></button>
        <Link href="/" className="brand" style={{ padding: 0 }}><span className="mark"><i /></span>Weekly Horse</Link>
      </div>
      <Sidebar open={open} />
      {open && <div className="sidescrim" onClick={() => setOpen(false)} aria-hidden="true" />}
      <div className="main">{children}</div>
      <SearchPalette />
    </div>
  );
}
