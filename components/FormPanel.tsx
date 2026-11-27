'use client';
import { useState } from 'react';
import { Modal } from './Modal';
import * as store from '@/lib/store';
import type { State } from '@/lib/types';

export function FormPanel({ boardId, s, onClose }: { boardId: string; s: State; onClose: () => void }) {
  const form = s.forms.find((f) => f.boardId === boardId);
  const cols = s.columns.filter((c) => c.boardId === boardId && c.type !== 'people').sort((a, b) => a.position - b.position);
  const [copied, setCopied] = useState(false);
  const link = form && typeof window !== 'undefined' ? `${window.location.origin}/forms/${form.slug}` : '';

  if (!form) {
    return (
      <Modal title="Collect requests with a form" onClose={onClose}>
        <p style={{ marginTop: 0 }}>Share a link anyone can fill in, no account needed. Every answer becomes a new item in the first group of this board.</p>
        <button className="btn primary" data-autofocus onClick={() => store.saveForm(boardId, {})}>Create a form</button>
      </Modal>
    );
  }
  const asked = (id: string) => form.questions.find((q) => q.columnId === id);
  const toggle = (id: string, label: string) => store.saveForm(boardId, { questions: asked(id) ? form.questions.filter((q) => q.columnId !== id) : [...form.questions, { columnId: id, label, required: false }] });
  const patchQ = (id: string, p: Partial<{ label: string; required: boolean }>) => store.saveForm(boardId, { questions: form.questions.map((q) => (q.columnId === id ? { ...q, ...p } : q)) });

  return (
    <Modal title="Form" onClose={onClose} wide>
      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-4)' }}>
        <button role="switch" aria-checked={form.enabled} aria-label="Accept answers" className={`switch${form.enabled ? ' on' : ''}`} onClick={() => store.saveForm(boardId, { enabled: !form.enabled })}><i /></button>
        <span>{form.enabled ? 'Accepting answers' : 'Paused. The link shows a closed message.'}</span>
      </div>
      <div className="field" style={{ marginTop: 'var(--space-5)' }}>
        <label htmlFor="flink">Link</label>
        <div className="invrow">
          <input id="flink" className="inp" readOnly value={link} onFocus={(e) => e.currentTarget.select()} />
          <button className="btn" onClick={async () => { try { await navigator.clipboard.writeText(link); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { /* clipboard blocked: the field is selectable */ } }}>{copied ? 'Copied' : 'Copy link'}</button>
        </div>
      </div>
      <div className="field" style={{ marginTop: 'var(--space-5)' }}><label htmlFor="ft">Title</label><input id="ft" className="inp" value={form.title} onChange={(e) => store.saveForm(boardId, { title: e.target.value })} /></div>
      <div className="field" style={{ marginTop: 'var(--space-5)' }}><label htmlFor="fi">Intro</label><input id="fi" className="inp" value={form.intro} onChange={(e) => store.saveForm(boardId, { intro: e.target.value })} /></div>
      <h3 className="h3">Questions</h3>
      <ul className="people">
        <li className="person"><span style={{ flex: 1 }}>Item name <small style={{ color: 'var(--color-text-subtle)' }}>(always asked)</small></span>
          <label className="sr-only" htmlFor="q-name">Label for item name</label><input id="q-name" className="inp" style={{ width: 220 }} value={asked('name')?.label ?? ''} onChange={(e) => patchQ('name', { label: e.target.value })} /></li>
        {cols.filter((c) => c.type !== 'timeline').map((c) => {
          const q = asked(c.id);
          return (
            <li key={c.id} className="person">
              <label style={{ flex: 1, display: 'flex', gap: 'var(--space-3)', alignItems: 'center' }}>
                <input type="checkbox" checked={!!q} onChange={() => toggle(c.id, c.title)} /> {c.title}
              </label>
              {q && (
                <>
                  <label className="sr-only" htmlFor={`q-${c.id}`}>Question text for {c.title}</label>
                  <input id={`q-${c.id}`} className="inp" style={{ width: 200 }} value={q.label} onChange={(e) => patchQ(c.id, { label: e.target.value })} />
                  <label style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center', whiteSpace: 'nowrap' }}><input type="checkbox" checked={q.required} onChange={(e) => patchQ(c.id, { required: e.target.checked })} /> Required</label>
                </>
              )}
            </li>
          );
        })}
      </ul>
    </Modal>
  );
}
