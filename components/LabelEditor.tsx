'use client';
import { useMemo, useState } from 'react';
import { Modal } from './Modal';
import { Icon } from './Icon';
import * as store from '@/lib/store';
import { MAX_LABELS, MAX_LABEL_LENGTH, TONES, TONE_NAMES, validateLabels } from '@/lib/labels';
import type { Automation, Column, State, StatusLabel, Tone } from '@/lib/types';

// Edit the labels of a status column: rename, recolour, add, remove, reorder. Nothing is saved until Save.
export function LabelEditor({ col, s, onClose }: { col: Column; s: State; onClose: () => void }) {
  const [rows, setRows] = useState<StatusLabel[]>(() => (col.settings.labels ?? []).map((l) => ({ ...l })));
  const [tried, setTried] = useState(false);
  const [error, setError] = useState('');
  const errs = useMemo(() => validateLabels(rows), [rows]);
  const use = (id: string) => s.items.filter((i) => i.boardId === col.boardId && s.cells[`${i.id}:${col.id}`] === id).length;
  const original = new Set((col.settings.labels ?? []).map((l) => l.id));
  const removed = (col.settings.labels ?? []).filter((l) => !rows.some((r) => r.id === l.id));
  const clearing = removed.reduce((n, l) => n + use(l.id), 0);
  const dependsOn = (a: Automation, id: string) => (a.trigger.type === 'status_changed' && a.trigger.labelId === id) || (a.action.type === 'set_status' && a.action.labelId === id);
  const pausing = s.automations.filter((a) => a.boardId === col.boardId && a.enabled && removed.some((r) => dependsOn(a, r.id))).length;

  const set = (id: string, patch: Partial<StatusLabel>) => setRows((r) => r.map((x) => (x.id === id ? { ...x, ...patch } : x)));
  const move = (i: number, d: -1 | 1) => setRows((r) => { const n = [...r]; [n[i], n[i + d]] = [n[i + d], n[i]]; return n; });
  const add = () => setRows((r) => [...r, { id: `new-${Math.random().toString(36).slice(2, 8)}`, name: '', tone: TONES[r.length % TONES.length] }]);
  const save = async () => {
    setTried(true);
    if (Object.keys(errs).length) return;
    const r = await store.updateStatusLabels(col.id, rows);
    if (!r.ok) { setError(r.error); return; }
    onClose();
  };

  return (
    <Modal title={`Labels for ${col.title}`} onClose={onClose} wide>
      <p className="sub" style={{ marginTop: 0 }}>Rename, recolour, add or remove the choices in this column. The order here is the order in menus and board lanes.</p>
      <ul className="lbl-list" aria-label="Labels">
        {rows.map((l, i) => {
          const e = (tried || (l.name.trim() !== '' && errs[l.id])) ? errs[l.id] : undefined;
          return (
            <li key={l.id} className="lbl-row">
              <div className="lbl-main">
                <span className={`pill tone-${l.tone}`} aria-hidden="true">{l.name.trim() || 'New label'}</span>
                <label className="sr-only" htmlFor={`ln-${l.id}`}>Name of label {i + 1}</label>
                <input id={`ln-${l.id}`} data-autofocus={i === rows.length - 1 && !original.has(l.id) ? true : undefined} className={`inp${e ? ' err' : ''}`} value={l.name} maxLength={MAX_LABEL_LENGTH + 10}
                  aria-invalid={!!e} aria-describedby={e ? `le-${l.id}` : undefined} onChange={(ev) => set(l.id, { name: ev.target.value })} />
                <div className="lbl-actions">
                  <button className="btn ghost sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${l.name.trim() || 'label'} up`}><span style={{ display: 'inline-flex', transform: 'rotate(180deg)' }}><Icon name="chev" /></span></button>
                  <button className="btn ghost sm" disabled={i === rows.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${l.name.trim() || 'label'} down`}><Icon name="chev" /></button>
                  <button className="btn ghost sm" disabled={rows.length === 1} onClick={() => setRows((r) => r.filter((x) => x.id !== l.id))} aria-label={`Remove ${l.name.trim() || 'label'}`}><Icon name="trash" /></button>
                </div>
              </div>
              <div role="radiogroup" aria-label={`Colour of ${l.name.trim() || 'label'}`} className="lbl-tones">
                {TONES.map((t: Tone) => (
                  <button key={t} role="radio" aria-checked={l.tone === t} aria-label={TONE_NAMES[t]} title={TONE_NAMES[t]} className={`swatch tone-${t}${l.tone === t ? ' on' : ''}`} onClick={() => set(l.id, { tone: t })} />
                ))}
              </div>
              {original.has(l.id) && use(l.id) > 0 && <small className="lbl-use">{use(l.id)} {use(l.id) === 1 ? 'item uses' : 'items use'} this label</small>}
              {e && <div id={`le-${l.id}`} className="help err" role="alert">{e}</div>}
            </li>
          );
        })}
      </ul>
      {tried && errs['*'] && <p className="help err" role="alert">{errs['*']}</p>}
      <button className="btn" onClick={add} disabled={rows.length >= MAX_LABELS} style={{ marginTop: 'var(--space-4)' }}><Icon name="plus" /> Add a label</button>
      {removed.length > 0 && (
        <p className="banner" role="status" style={{ margin: 'var(--space-5) 0 0', borderRadius: 'var(--radius-md)', padding: 'var(--space-4)' }}>
          Removing {removed.map((r) => `“${r.name}”`).join(', ')} will clear it on {clearing} {clearing === 1 ? 'item' : 'items'}
          {pausing > 0 ? ` and pause ${pausing} ${pausing === 1 ? 'automation' : 'automations'} that depend on ${removed.length === 1 ? 'it' : 'them'}` : ''}.
        </p>
      )}
      {error && <p className="help err" role="alert">{error}</p>}
      <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-6)' }}>
        <button className="btn primary" onClick={save}>Save labels</button>
        <button className="btn" onClick={onClose}>Cancel</button>
      </div>
    </Modal>
  );
}
