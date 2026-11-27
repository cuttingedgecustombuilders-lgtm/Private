'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Popover } from './Popover';
import type { CellValue, Column, User } from '@/lib/types';

const today = () => new Date().toISOString().slice(0, 10);

function EditableText({ value, display, onSave, placeholder, numeric, label }: {
  value: string; display?: string; onSave: (v: string) => void; placeholder: string; numeric?: boolean; label: string;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (editing) ref.current?.select(); }, [editing]);
  if (!editing) {
    return (
      <button className={`txt${value ? '' : ' ph'}${numeric ? ' num right' : ''}`} aria-label={`${label}: ${value || 'empty'}. Edit`}
        onClick={() => { setDraft(value); setEditing(true); }}>
        {value ? (display ?? value) : placeholder}
      </button>
    );
  }
  const commit = () => { setEditing(false); if (draft !== value) onSave(draft); };
  return (
    <input ref={ref} className={`cellinp${numeric ? ' num right' : ''}`} value={draft} aria-label={label}
      inputMode={numeric ? 'decimal' : undefined} onChange={(e) => setDraft(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') commit(); if (e.key === 'Escape') { setEditing(false); } }} />
  );
}

export function NameCell({ value, onSave }: { value: string; onSave: (v: string) => void }) {
  return <EditableText value={value} onSave={(v) => v.trim() && onSave(v.trim())} placeholder="Untitled item" label="Item name" />;
}

export function StatusCell({ col, value, onChange }: { col: Column; value: CellValue; onChange: (v: CellValue) => void }) {
  const labels = col.settings.labels ?? [];
  const cur = labels.find((l) => l.id === value);
  return (
    <Popover label={`${col.title} options`}
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={`pill tone-${cur?.tone ?? 'slate'}${cur ? '' : ' unset'}`} onClick={toggle}
          aria-haspopup="menu" aria-expanded={open} aria-label={`${col.title}: ${cur?.name ?? 'not set'}`}>
          {cur?.name ?? 'Set status'}
        </button>
      )}>
      {(close) => (
        <>
          {labels.map((l) => (
            <button key={l.id} role="menuitemradio" aria-checked={l.id === value} className={`opt tone-${l.tone}`}
              onClick={() => { onChange(l.id); close(); }}>
              <span className="dot" /> {l.name} {l.id === value && <span className="tick"><Icon name="check" /></span>}
            </button>
          ))}
          {cur && <button role="menuitem" className="opt" onClick={() => { onChange(null); close(); }}>Clear</button>}
        </>
      )}
    </Popover>
  );
}

export function PeopleCell({ col, value, users, onChange }: {
  col: Column; value: CellValue; users: User[]; onChange: (v: CellValue) => void;
}) {
  const ids = Array.isArray(value) ? value : [];
  const picked = ids.map((id) => users.find((u) => u.id === id)).filter(Boolean) as User[];
  const toggle = (id: string) => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  return (
    <Popover label={`${col.title} people`}
      trigger={({ open, toggle: t, ref }) => (
        <button ref={ref} className="txt" onClick={t} aria-haspopup="menu" aria-expanded={open}
          aria-label={`${col.title}: ${picked.map((u) => u.name).join(', ') || 'nobody'}`}>
          {picked.length === 0 ? <span className="ph">Assign</span> : (
            <span className="avs">
              {picked.slice(0, 3).map((u) => <span key={u.id} className={`av tone-${u.tone}`} title={u.name}>{u.initials}</span>)}
              {picked.length > 3 && <span className="av more">+{picked.length - 3}</span>}
            </span>
          )}
        </button>
      )}>
      {() => (
        <>
          <div className="menuhead">People</div>
          {users.map((u) => (
            <button key={u.id} role="menuitemcheckbox" aria-checked={ids.includes(u.id)} className="opt" onClick={() => toggle(u.id)}>
              <span className={`av tone-${u.tone}`} style={{ marginLeft: 0 }}>{u.initials}</span> {u.name}
              {ids.includes(u.id) && <span className="tick"><Icon name="check" /></span>}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

function formatDate(v: string) {
  const d = new Date(`${v}T00:00:00`);
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function DateCell({ col, value, done, onChange }: { col: Column; value: CellValue; done: boolean; onChange: (v: CellValue) => void }) {
  const v = typeof value === 'string' && value ? value : null;
  const late = v && !done && v < today();
  const isToday = v === today();
  return (
    <Popover label={`${col.title} date`}
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={`txt num${v ? '' : ' ph'}${late ? ' late' : ''}${isToday ? ' today' : ''}`} onClick={toggle}
          aria-haspopup="menu" aria-expanded={open} aria-label={`${col.title}: ${v ? formatDate(v) : 'not set'}${late ? ', overdue' : ''}`}>
          {late && <Icon name="clock" />} {v ? (isToday ? 'Today' : formatDate(v)) : 'Set date'}
        </button>
      )}>
      {(close) => (
        <div style={{ padding: 'var(--space-3)' }}>
          <label className="menuhead" htmlFor={`d-${col.id}`}>Pick a date</label>
          <input id={`d-${col.id}`} className="inp" type="date" value={v ?? ''} autoFocus
            onChange={(e) => { onChange(e.target.value || null); close(); }} />
          {v && <button className="btn ghost sm" style={{ marginTop: 'var(--space-3)' }} onClick={() => { onChange(null); close(); }}>Clear</button>}
        </div>
      )}
    </Popover>
  );
}

export function NumberCell({ col, value, onChange }: { col: Column; value: CellValue; onChange: (v: CellValue) => void }) {
  const unit = col.settings.unit ?? '';
  const text = typeof value === 'number' ? `${unit}${value.toLocaleString('en-US')}` : '';
  return (
    <EditableText value={typeof value === 'number' ? String(value) : ''} display={text} numeric label={col.title} placeholder="—"
      onSave={(raw) => { const n = Number(raw.replace(/[^0-9.\-]/g, '')); onChange(raw.trim() === '' || Number.isNaN(n) ? null : n); }} />
  );
}

export function TextCell({ col, value, onChange }: { col: Column; value: CellValue; onChange: (v: CellValue) => void }) {
  return <EditableText value={typeof value === 'string' ? value : ''} label={col.title} placeholder="Add text" onSave={(v) => onChange(v)} />;
}

export function TimelineCell({ col, value, onChange }: { col: Column; value: CellValue; onChange: (v: CellValue) => void }) {
  const range = Array.isArray(value) && value.length === 2 ? (value as string[]) : null;
  const [start, setStart] = useState(range?.[0] ?? '');
  const [end, setEnd] = useState(range?.[1] ?? '');
  const bad = !!start && !!end && end < start;
  const fmt = (v: string) => new Date(`${v}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  return (
    <Popover label={`${col.title} range`}
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={`txt num${range ? '' : ' ph'}`} onClick={() => { setStart(range?.[0] ?? ''); setEnd(range?.[1] ?? ''); toggle(); }}
          aria-haspopup="menu" aria-expanded={open} aria-label={`${col.title}: ${range ? `${fmt(range[0])} to ${fmt(range[1])}` : 'not set'}`}>
          {range ? `${fmt(range[0])} – ${fmt(range[1])}` : 'Set dates'}
        </button>
      )}>
      {(close) => (
        <div style={{ padding: 'var(--space-3)', display: 'grid', gap: 'var(--space-3)' }}>
          <div className="field"><label htmlFor={`ts-${col.id}`}>Start</label><input id={`ts-${col.id}`} className="inp" type="date" value={start} onChange={(e) => setStart(e.target.value)} /></div>
          <div className="field"><label htmlFor={`te-${col.id}`}>End</label><input id={`te-${col.id}`} className={`inp${bad ? ' err' : ''}`} type="date" value={end} aria-invalid={bad} onChange={(e) => setEnd(e.target.value)} /></div>
          {bad && <p className="help err" role="alert" style={{ margin: 0 }}>The end date can&apos;t be before the start.</p>}
          <div style={{ display: 'flex', gap: 'var(--space-3)' }}>
            <button className="btn primary sm" disabled={!start || !end || bad} onClick={() => { onChange([start, end]); close(); }}>Save</button>
            {range && <button className="btn ghost sm" onClick={() => { onChange(null); close(); }}>Clear</button>}
          </div>
        </div>
      )}
    </Popover>
  );
}
