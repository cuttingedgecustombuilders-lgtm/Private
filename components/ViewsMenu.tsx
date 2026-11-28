'use client';
import { useState } from 'react';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Popover } from './Popover';
import * as store from '@/lib/store';
import { canEdit, MAX_VIEW_NAME } from '@/lib/store';
import { emptyView, type ViewSettings } from '@/lib/view';
import type { SavedViewSettings, State } from '@/lib/types';

const norm = (v: ViewSettings | SavedViewSettings): string => JSON.stringify({ q: v.search.trim(), s: [...v.statusIds].sort(), p: [...v.personIds].sort(), c: v.sortColId, d: v.sortColId ? v.sortDir : 'asc', g: v.groupBy });

// Saved views: a name for a combination of search, filters, sort and grouping. Shared with everyone on the board.
export function ViewsMenu({ boardId, s, view, setView, activeId, setActiveId }: {
  boardId: string; s: State; view: ViewSettings; setView: (v: ViewSettings) => void; activeId: string | null; setActiveId: (id: string | null) => void;
}) {
  const views = s.savedViews.filter((v) => v.boardId === boardId);
  const active = views.find((v) => v.id === activeId) ?? null;
  const modified = !!active && norm(active.settings) !== norm(view);
  const editor = canEdit(s);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [err, setErr] = useState('');

  const apply = (id: string) => {
    const v = views.find((x) => x.id === id); if (!v) return;
    // drop anything the board no longer has (a removed label or column) so an old view never hides everything
    const labels = new Set(s.columns.filter((c) => c.boardId === boardId && c.type === 'status').flatMap((c) => (c.settings.labels ?? []).map((l) => l.id)));
    const colIds = new Set(s.columns.filter((c) => c.boardId === boardId).map((c) => c.id));
    const st = v.settings;
    setView({ ...emptyView, ...st, statusIds: st.statusIds.filter((x) => labels.has(x)), sortColId: st.sortColId && colIds.has(st.sortColId) ? st.sortColId : null, groupBy: st.groupBy && colIds.has(st.groupBy) ? st.groupBy : null });
    setActiveId(id);
  };
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = await store.saveView(boardId, name, view);
    if (!r.ok) { setErr(r.error); return; }
    setActiveId(r.view.id); setSaving(false); setName(''); setErr('');
  };

  return (
    <>
      <Popover label="Saved views"
        trigger={({ toggle, ref, open }) => (
          <button ref={ref} className={`chip${active ? ' on' : ''}`} onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
            <Icon name="table" /> {active ? active.name : 'Views'}{modified ? ' (edited)' : ''}
          </button>
        )}>
        {(close) => (
          <>
            <div className="menuhead">Saved views</div>
            {views.length === 0 && <div className="menuhead" style={{ textTransform: 'none', letterSpacing: 0 }}>None yet. Set up a filter, sort or grouping, then save it here.</div>}
            {views.map((v) => (
              <button key={v.id} role="menuitemradio" aria-checked={v.id === activeId} className="opt" onClick={() => { apply(v.id); close(); }}>
                {v.name} {v.id === activeId && <span className="tick"><Icon name="check" /></span>}
              </button>
            ))}
            {editor && (
              <>
                <div className="menuhead">This view</div>
                <button role="menuitem" className="opt" onClick={() => { setSaving(true); close(); }}>Save as a new view…</button>
                {active && <button role="menuitem" className="opt" disabled={!modified} onClick={() => { store.updateView(active.id, view); close(); }}>Update “{active.name}”</button>}
                {active && <button role="menuitem" className="opt" onClick={() => { store.deleteView(active.id); setActiveId(null); close(); }}><Icon name="trash" /> Delete “{active.name}”</button>}
              </>
            )}
            {active && <button role="menuitem" className="opt" onClick={() => { setView(emptyView); setActiveId(null); close(); }}>Back to all items</button>}
          </>
        )}
      </Popover>
      {saving && (
        <Modal title="Save this view" onClose={() => { setSaving(false); setErr(''); }}>
          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="vn">Name</label>
              <input id="vn" data-autofocus className={`inp${err ? ' err' : ''}`} value={name} maxLength={MAX_VIEW_NAME + 10} aria-invalid={!!err} aria-describedby={err ? 'vn-err' : 'vn-help'}
                onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="For example: Blocked, by owner" />
              {err ? <div id="vn-err" className="help err" role="alert">{err}</div> : <div id="vn-help" className="help">Everyone on this board will see it. It keeps your search, filters, sort and grouping.</div>}
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-5)' }}>
              <button className="btn primary" type="submit">Save view</button>
              <button className="btn" type="button" onClick={() => { setSaving(false); setErr(''); }}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
    </>
  );
}
