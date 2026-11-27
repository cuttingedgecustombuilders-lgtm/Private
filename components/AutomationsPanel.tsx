'use client';
import { useState } from 'react';
import { Modal } from './Modal';
import * as store from '@/lib/store';
import type { Action, State, Trigger } from '@/lib/types';

type TriggerKind = 'any_status' | 'status_to' | 'item_created';
type ActionKind = 'notify' | 'set_status' | 'assign';

export function AutomationsPanel({ boardId, s, onClose }: { boardId: string; s: State; onClose: () => void }) {
  const cols = s.columns.filter((c) => c.boardId === boardId);
  const statusCol = cols.find((c) => c.type === 'status');
  const peopleCol = cols.find((c) => c.type === 'people');
  const labels = statusCol?.settings.labels ?? [];
  const list = s.automations.filter((a) => a.boardId === boardId);
  const used = s.automations.reduce((n, a) => n + a.runs, 0);

  const [tk, setTk] = useState<TriggerKind>(statusCol ? 'status_to' : 'item_created');
  const [tLabel, setTLabel] = useState(labels[0]?.id ?? '');
  const [ak, setAk] = useState<ActionKind>('notify');
  const [aUser, setAUser] = useState(s.users[0]?.id ?? '');
  const [aLabel, setALabel] = useState(labels[0]?.id ?? '');
  const [error, setError] = useState('');

  const labelName = (id: string | null) => labels.find((l) => l.id === id)?.name ?? 'any status';
  const userName = (id: string) => s.users.find((u) => u.id === id)?.name ?? 'someone';
  const sentence = (t: Trigger, a: Action) => {
    const when = t.type === 'item_created' ? 'a new item is added' : t.labelId ? `status changes to "${labelName(t.labelId)}"` : 'the status changes';
    const then = a.type === 'notify' ? `notify ${userName(a.userId)}` : a.type === 'assign' ? `assign ${userName(a.userId)}` : `set status to "${labelName(a.labelId)}"`;
    return { when, then };
  };

  const add = async () => {
    setError('');
    if ((tk !== 'item_created' || ak === 'set_status') && !statusCol) { setError('This board needs a Status column for that recipe.'); return; }
    if (ak === 'assign' && !peopleCol) { setError('This board needs a People column to assign someone.'); return; }
    const trigger: Trigger = tk === 'item_created' ? { type: 'item_created' } : { type: 'status_changed', columnId: statusCol!.id, labelId: tk === 'status_to' ? tLabel : null };
    const action: Action = ak === 'notify' ? { type: 'notify', userId: aUser }
      : ak === 'assign' ? { type: 'assign', columnId: peopleCol!.id, userId: aUser }
      : { type: 'set_status', columnId: statusCol!.id, labelId: aLabel };
    // A recipe that sets the status it listens for would loop; the engine stops it at depth 5, but warn anyway.
    if (trigger.type === 'status_changed' && action.type === 'set_status' && (trigger.labelId === null || trigger.labelId === action.labelId)) {
      setError('That recipe would trigger itself. Pick a different status to set.'); return;
    }
    const { when, then } = sentence(trigger, action);
    await store.createAutomation(boardId, `When ${when}, ${then}`, trigger, action);
  };

  return (
    <Modal title="Automations" onClose={onClose} wide>
      <p className="sub" style={{ marginTop: 0 }}>Set a rule once and it runs every time. <span className="num">{used} of {store.AUTOMATION_QUOTA}</span> monthly runs used on the Free plan.</p>
      <div className="meter" role="img" aria-label={`${used} of ${store.AUTOMATION_QUOTA} runs used`}><i style={{ width: `${Math.min(100, (used / store.AUTOMATION_QUOTA) * 100)}%` }} /></div>

      <section aria-label="Build a rule" className="recipe">
        <div className="recipeline">
          <span className="rw">When</span>
          <label className="sr-only" htmlFor="tk">Trigger</label>
          <select id="tk" className="inp sel" value={tk} onChange={(e) => setTk(e.target.value as TriggerKind)}>
            <option value="status_to" disabled={!statusCol}>status changes to…</option>
            <option value="any_status" disabled={!statusCol}>status changes at all</option>
            <option value="item_created">a new item is added</option>
          </select>
          {tk === 'status_to' && (
            <>
              <label className="sr-only" htmlFor="tl">Status</label>
              <select id="tl" className="inp sel" value={tLabel} onChange={(e) => setTLabel(e.target.value)}>
                {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </>
          )}
        </div>
        <div className="recipeline">
          <span className="rw">Then</span>
          <label className="sr-only" htmlFor="ak">Action</label>
          <select id="ak" className="inp sel" value={ak} onChange={(e) => setAk(e.target.value as ActionKind)}>
            <option value="notify">notify</option>
            <option value="assign" disabled={!peopleCol}>assign</option>
            <option value="set_status" disabled={!statusCol}>set status to…</option>
          </select>
          {ak !== 'set_status' ? (
            <>
              <label className="sr-only" htmlFor="au">Person</label>
              <select id="au" className="inp sel" value={aUser} onChange={(e) => setAUser(e.target.value)}>
                {s.users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            </>
          ) : (
            <>
              <label className="sr-only" htmlFor="al">Status to set</label>
              <select id="al" className="inp sel" value={aLabel} onChange={(e) => setALabel(e.target.value)}>
                {labels.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
              </select>
            </>
          )}
          <button className="btn primary" onClick={add}>Add rule</button>
        </div>
        {error && <p className="help err" role="alert">{error}</p>}
      </section>

      <h3 className="h3">Rules on this board</h3>
      {list.length === 0 ? (
        <div className="empty" style={{ padding: 'var(--space-6)' }}><h2>No rules yet</h2><p>Build one above, for example &ldquo;when status changes to Blocked, notify Maya&rdquo;.</p></div>
      ) : (
        <ul className="rules">
          {list.map((a) => (
            <li key={a.id} className="rule">
              <button role="switch" aria-checked={a.enabled} aria-label={`${a.enabled ? 'Pause' : 'Turn on'} rule: ${a.name}`} className={`switch${a.enabled ? ' on' : ''}`} onClick={() => store.toggleAutomation(a.id)}><i /></button>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div>{a.name}</div>
                <small className="num" style={{ color: 'var(--color-text-subtle)' }}>{a.runs} {a.runs === 1 ? 'run' : 'runs'}{a.enabled ? '' : ' · paused'}</small>
              </div>
              <button className="linkbtn" onClick={() => store.deleteAutomation(a.id)} aria-label={`Delete rule: ${a.name}`}>Delete</button>
            </li>
          ))}
        </ul>
      )}
    </Modal>
  );
}
