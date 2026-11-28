'use client';
import { useState } from 'react';
import { Icon } from './Icon';
import { Modal } from './Modal';
import { Popover } from './Popover';
import * as store from '@/lib/store';
import { canEdit, MAX_WORKSPACE_NAME, MAX_WORKSPACES } from '@/lib/store';
import type { State } from '@/lib/types';

// The workspace picker at the top of the sidebar: switch, create, rename, delete.
export function WorkspaceSwitcher({ s }: { s: State }) {
  const current = s.workspaces.find((w) => w.id === s.currentWorkspaceId) ?? s.workspaces[0];
  const admin = s.members.find((m) => m.userId === s.currentUserId)?.role === 'admin';
  const [dialog, setDialog] = useState<null | 'create' | 'rename' | 'delete'>(null);
  const [name, setName] = useState('');
  const [typed, setTyped] = useState('');
  const [err, setErr] = useState('');
  const close = () => { setDialog(null); setErr(''); setName(''); setTyped(''); };
  const boards = s.boards.filter((b) => b.workspaceId === current?.id);
  const items = s.items.filter((i) => !i.parentId && boards.some((b) => b.id === i.boardId)).length;
  void canEdit;

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const r = dialog === 'create' ? await store.createWorkspace(name) : await store.renameWorkspace(current.id, name);
    if (!r.ok) { setErr(r.error); return; }
    close();
  };
  const remove = async () => {
    const r = await store.deleteWorkspace(current.id);
    if (!r.ok) { setErr(r.error); return; }
    close();
  };

  return (
    <>
      <Popover label="Workspaces"
        trigger={({ toggle, ref, open }) => (
          <button ref={ref} className="wsbtn" onClick={toggle} aria-haspopup="menu" aria-expanded={open}>
            <span className="wsname">{current?.name}</span><Icon name="chev" />
            <span className="sr-only">Workspace. Switch or manage</span>
          </button>
        )}>
        {(done) => (
          <>
            <div className="menuhead">Workspaces</div>
            {s.workspaces.map((w) => (
              <button key={w.id} role="menuitemradio" aria-checked={w.id === current?.id} className="opt" onClick={() => { store.switchWorkspace(w.id); done(); }}>
                {w.name} {w.id === current?.id && <span className="tick"><Icon name="check" /></span>}
              </button>
            ))}
            {admin && (
              <>
                <div className="menuhead">Manage</div>
                <button role="menuitem" className="opt" disabled={s.workspaces.length >= MAX_WORKSPACES} onClick={() => { setName(''); setDialog('create'); done(); }}><Icon name="plus" /> New workspace…</button>
                <button role="menuitem" className="opt" onClick={() => { setName(current.name); setDialog('rename'); done(); }}>Rename “{current.name}”…</button>
                <button role="menuitem" className="opt" disabled={s.workspaces.length <= 1} title={s.workspaces.length <= 1 ? 'An account needs at least one workspace' : undefined} onClick={() => { setDialog('delete'); done(); }}><Icon name="trash" /> Delete “{current.name}”…</button>
              </>
            )}
          </>
        )}
      </Popover>
      {(dialog === 'create' || dialog === 'rename') && (
        <Modal title={dialog === 'create' ? 'New workspace' : 'Rename workspace'} onClose={close}>
          <form onSubmit={submit} noValidate>
            <div className="field">
              <label htmlFor="wsn">Name</label>
              <input id="wsn" data-autofocus className={`inp${err ? ' err' : ''}`} value={name} maxLength={MAX_WORKSPACE_NAME + 10} aria-invalid={!!err} aria-describedby={err ? 'wsn-err' : 'wsn-help'}
                onChange={(e) => { setName(e.target.value); setErr(''); }} placeholder="For example: Client work" />
              {err ? <div id="wsn-err" className="help err" role="alert">{err}</div> : <div id="wsn-help" className="help">A workspace groups boards. People and billing stay the same across workspaces.</div>}
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-5)' }}>
              <button className="btn primary" type="submit">{dialog === 'create' ? 'Create workspace' : 'Save name'}</button>
              <button className="btn" type="button" onClick={close}>Cancel</button>
            </div>
          </form>
        </Modal>
      )}
      {dialog === 'delete' && current && (
        <Modal title={`Delete “${current.name}”?`} onClose={close}>
          <p style={{ marginTop: 0 }}>
            This deletes the workspace and everything in it: <b>{boards.length} {boards.length === 1 ? 'board' : 'boards'}</b> and <b>{items} {items === 1 ? 'item' : 'items'}</b>, with their updates, automations and forms. It cannot be undone.
          </p>
          <div className="field">
            <label htmlFor="wsd">Type the workspace name to confirm</label>
            <input id="wsd" data-autofocus className="inp" value={typed} onChange={(e) => setTyped(e.target.value)} autoComplete="off" />
          </div>
          {err && <p className="help err" role="alert">{err}</p>}
          <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-5)' }}>
            <button className="btn danger" disabled={typed.trim() !== current.name} onClick={remove}>Delete workspace</button>
            <button className="btn" onClick={close}>Keep it</button>
          </div>
        </Modal>
      )}
    </>
  );
}
