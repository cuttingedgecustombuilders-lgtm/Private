'use client';
import { useEffect, useRef, useState } from 'react';
import { Icon } from './Icon';
import { Popover } from './Popover';
import type { CellValue, Column, User } from '@/lib/types';

// Accessible names: every button's name STARTS with its visible text and a hidden suffix adds
// the column name (WCAG 2.5.3 label in name), e.g. visible "In progress" is read "In progress, Status".
const today = () => new Date().toISOString().slice(0, 10);
const Sfx = ({ children }: { children: React.ReactNode }) => <span className="sr-only">{children}</span>;

function EditableText({ value, display, onSave, placeholder, numeric, label, ro }: {
  value: string; display?: string; onSave: (v: string) => void; placeholder: string; numeric?: boolean; label: string; ro?: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => { if (editing) ref.current?.select(); }, [editing]);
  const shown = value ? (display ?? value) : placeholder;
  if (ro) return <span className={`txt ro${value ? '' : ' ph'}${numeric ? ' num right' : ''}`}>{shown}<Sfx>, {label}</Sfx></span>;
  if (!editing) {
    return (
      <button className={`txt${value ? '' : ' ph'}${numeric ? ' num right' : ''}`} onClick={() => { setDraft(value); setEditing(true); }}>
        {shown}<Sfx>, {label}. Edit</Sfx>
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

export function NameCell({ value, onSave, ro }: { value: string; onSave: (v: string) => void; ro?: boolean }) {
  return <EditableText value={value} onSave={(v) => v.trim() && onSave(v.trim())} placeholder="Untitled item" label="Item name" ro={ro} />;
}

export function StatusCell({ col, value, onChange, ro }: { col: Column; value: CellValue; onChange: (v: CellValue) => void; ro?: boolean }) {
  const labels = col.settings.labels ?? [];
  const cur = labels.find((l) => l.id === value);
  const text = cur?.name ?? 'Set status';
  if (ro) return <span className={`pill tone-${cur?.tone ?? 'slate'}${cur ? '' : ' unset'}`}>{cur?.name ?? 'No status'}<Sfx>, {col.title}</Sfx></span>;
  return (
    <Popover label={`${col.title} options`}
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={`pill tone-${cur?.tone ?? 'slate'}${cur ? '' : ' unset'}`} onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
          {text}<Sfx>, {col.title}</Sfx>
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

export function PeopleCell({ col, value, users, onChange, ro }: {
  col: Column; value: CellValue; users: User[]; onChange: (v: CellValue) => void; ro?: boolean;
}) {
  const ids = Array.isArray(value) ? value : [];
  const picked = ids.map((id) => users.find((u) => u.id === id)).filter(Boolean) as User[];
  const toggle = (id: string) => onChange(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const body = picked.length === 0 ? <span className="ph">Assign</span> : (
    <span className="avs" aria-hidden="true">
      {picked.slice(0, 3).map((u) => <span key={u.id} className={`av tone-${u.tone}`}>{u.initials}</span>)}
      {picked.length > 3 && <span className="av more">+{picked.length - 3}</span>}
    </span>
  );
  const names = picked.length ? picked.map((u) => u.name).join(', ') : 'nobody';
  if (ro) return <span className="txt ro">{body}<Sfx>{col.title}: {names}</Sfx></span>;
  return (
    <Popover label={`${col.title} people`}
      trigger={({ open, toggle: t, ref }) => (
        <button ref={ref} className="txt" onClick={t} aria-haspopup="menu" aria-expanded={open}>
          {body}<Sfx>{picked.length === 0 ? `, ${col.title}` : `${col.title}: ${names}`}</Sfx>
        </button>
      )}>
      {() => (
        <>
          <div className="menuhead">People</div>
          {users.map((u) => (
            <button key={u.id} role="menuitemcheckbox" aria-checked={ids.includes(u.id)} className="opt" onClick={() => toggle(u.id)}>
              <span className={`av tone-${u.tone}`} style={{ marginLeft: 0 }} aria-hidden="true">{u.initials}</span> {u.name}
              {ids.includes(u.id) && <span className="tick"><Icon name="check" /></span>}
            </button>
          ))}
        </>
      )}
    </Popover>
  );
}

function formatDate(v: string) {
  return new Date(`${v}T00:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

export function DateCell({ col, value, done, onChange, ro }: { col: Column; value: CellValue; done: boolean; onChange: (v: CellValue) => void; ro?: boolean }) {
  const v = typeof value === 'string' && value ? value : null;
  const late = v && !done && v < today();
  const isToday = v === today();
  const cls = `txt num${v ? '' : ' ph'}${late ? ' late' : ''}${isToday ? ' today' : ''}`;
  const text = v ? (isToday ? 'Today' : formatDate(v)) : 'Set date';
  const inner = <>{late && <Icon name="clock" />} {text}<Sfx>, {col.title}{late ? ', overdue' : ''}</Sfx></>;
  if (ro) return <span className={`${cls} ro`}>{v ? inner : <>No date<Sfx>, {col.title}</Sfx></>}</span>;
  return (
    <Popover label={`${col.title} date`} kind="dialog"
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={cls} onClick={toggle} aria-haspopup="menu" aria-expanded={open}>{inner}</button>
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

export function NumberCell({ col, value, onChange, ro }: { col: Column; value: CellValue; onChange: (v: CellValue) => void; ro?: boolean }) {
  const unit = col.settings.unit ?? '';
  const text = typeof value === 'number' ? `${unit}${value.toLocaleString('en-US')}` : '';
  return (
    <EditableText value={typeof value === 'number' ? String(value) : ''} display={text} numeric label={col.title} placeholder="—" ro={ro}
      onSave={(raw) => { const n = Number(raw.replace(/[^0-9.\-]/g, '')); onChange(raw.trim() === '' || Number.isNaN(n) ? null : n); }} />
  );
}

export function TextCell({ col, value, onChange, ro }: { col: Column; value: CellValue; onChange: (v: CellValue) => void; ro?: boolean }) {
  return <EditableText value={typeof value === 'string' ? value : ''} label={col.title} placeholder="Add text" ro={ro} onSave={(v) => onChange(v)} />;
}

// Long text: shows one line of it in the grid, edits in a small box (several lines, Ctrl or Cmd+Enter to save).
export const LONG_TEXT_MAX = 5000;
export function LongTextCell({ col, value, onChange, ro }: { col: Column; value: CellValue; onChange: (v: CellValue) => void; ro?: boolean }) {
  const full = typeof value === 'string' ? value : '';
  const preview = full.replace(/\s+/g, ' ').trim();
  const shown = preview.length > 120 ? `${preview.slice(0, 120)}…` : preview;
  const [draft, setDraft] = useState(full);
  if (ro) return <span className={`txt ro${shown ? '' : ' ph'}`}>{shown || 'No text'}<Sfx>, {col.title}</Sfx></span>;
  const left = LONG_TEXT_MAX - draft.length;
  return (
    <Popover label={`${col.title} text`} kind="dialog"
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={`txt${shown ? '' : ' ph'}`} onClick={() => { setDraft(full); toggle(); }} aria-haspopup="menu" aria-expanded={open}>
          {shown || 'Add text'}<Sfx>, {col.title}. Edit</Sfx>
        </button>
      )}>
      {(close) => (
        <form className="ltbox" onSubmit={(e) => { e.preventDefault(); onChange(draft.trim() === '' ? null : draft); close(); }}>
          <label className="sr-only" htmlFor={`lt-${col.id}`}>{col.title}</label>
          <textarea id={`lt-${col.id}`} className="inp ta" rows={7} autoFocus value={draft} maxLength={LONG_TEXT_MAX} aria-describedby={`ltc-${col.id}`}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); onChange(draft.trim() === '' ? null : draft); close(); } }} />
          <div className="ltfoot">
            <span id={`ltc-${col.id}`} className={`help${left < 100 ? ' err' : ''}`} style={{ margin: 0 }}>{left < 500 ? `${left} characters left` : 'Ctrl or Cmd+Enter to save'}</span>
            <span className="spacer" />
            <button type="button" className="btn ghost sm" onClick={close}>Cancel</button>
            <button type="submit" className="btn primary sm">Save</button>
          </div>
        </form>
      )}
    </Popover>
  );
}

export function TimelineCell({ col, value, onChange, ro }: { col: Column; value: CellValue; onChange: (v: CellValue) => void; ro?: boolean }) {
  const range = Array.isArray(value) && value.length === 2 ? (value as string[]) : null;
  const [start, setStart] = useState(range?.[0] ?? '');
  const [end, setEnd] = useState(range?.[1] ?? '');
  const bad = !!start && !!end && end < start;
  const text = range ? `${formatDate(range[0])} – ${formatDate(range[1])}` : 'Set dates';
  if (ro) return <span className={`txt num ro${range ? '' : ' ph'}`}>{range ? text : 'No dates'}<Sfx>, {col.title}</Sfx></span>;
  return (
    <Popover label={`${col.title} range`} kind="dialog"
      trigger={({ open, toggle, ref }) => (
        <button ref={ref} className={`txt num${range ? '' : ' ph'}`} onClick={() => { setStart(range?.[0] ?? ''); setEnd(range?.[1] ?? ''); toggle(); }}
          aria-haspopup="menu" aria-expanded={open}>{text}<Sfx>, {col.title}</Sfx></button>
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
