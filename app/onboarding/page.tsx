'use client';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { Icon } from '@/components/Icon';
import * as store from '@/lib/store';
import { createBoard, inviteMember, renameWorkspace, type TemplateKind } from '@/lib/store';

const USES: { kind: TemplateKind; title: string; text: string; icon: string }[] = [
  { kind: 'project', title: 'Plan a project', text: 'To do, in progress and done, with owners, due dates and a timeline.', icon: 'timeline' },
  { kind: 'pipeline', title: 'Track deals', text: 'Stages from first contact to won, with a rep and a deal value.', icon: 'chart' },
  { kind: 'content', title: 'Run a content calendar', text: 'Ideas through to published, with a publish date.', icon: 'calendar' },
  { kind: 'blank', title: 'Start from scratch', text: 'A blank board with status, owner and due date.', icon: 'plus' },
];

export default function Onboarding() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<TemplateKind>('project');
  const [ws, setWs] = useState('');
  const [board, setBoard] = useState('');
  const [emails, setEmails] = useState('');
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);

  const finish = async () => {
    setBusy(true); setErr('');
    if (ws.trim()) await renameWorkspace(store.workspaceIdNow(), ws);  // only an admin can; a member's name is simply not applied
    const r = await createBoard(board.trim() || 'My first board', 'teal', kind);
    if (!r.ok) { setBusy(false); setErr(r.error); return; }
    for (const e of emails.split(/[\s,;]+/).filter(Boolean)) await inviteMember(e, 'member');
    router.push(`/boards/${r.board.id}`);
  };

  return (
    <main className="authwrap">
      <div className="authcard card" style={{ width: 'min(640px, 100%)' }}>
        <p className="sub" style={{ margin: 0 }} aria-live="polite">Step {step} of 3</p>
        <div className="meter" role="img" aria-label={`Step ${step} of 3`} style={{ margin: 'var(--space-3) 0 var(--space-6)' }}><i style={{ width: `${(step / 3) * 100}%` }} /></div>
        {step === 1 && (
          <>
            <h1 className="ob">What will you use it for?</h1>
            <p className="sub">We will set up a board to match. You can change everything later.</p>
            <div role="radiogroup" aria-label="Use case" className="usegrid">
              {USES.map((u) => (
                <button key={u.kind} role="radio" aria-checked={kind === u.kind} className={`usecard${kind === u.kind ? ' sel' : ''}`} onClick={() => setKind(u.kind)}>
                  <Icon name={u.icon} /><b>{u.title}</b><small>{u.text}</small>
                </button>
              ))}
            </div>
          </>
        )}
        {step === 2 && (
          <>
            <h1 className="ob">Name your space</h1>
            <p className="sub">A workspace holds your boards. The first board is where you will start.</p>
            <div style={{ display: 'grid', gap: 'var(--space-5)', marginTop: 'var(--space-6)' }}>
              <div className="field"><label htmlFor="ws">Workspace name</label><input id="ws" className="inp" placeholder="Studio" value={ws} onChange={(e) => setWs(e.target.value)} /></div>
              <div className="field"><label htmlFor="bn">First board</label><input id="bn" className="inp" placeholder="My first board" value={board} onChange={(e) => setBoard(e.target.value)} /></div>
            </div>
          </>
        )}
        {step === 3 && (
          <>
            <h1 className="ob">Bring your people</h1>
            <p className="sub">Add teammates now or skip this and invite them later.</p>
            <div className="field" style={{ marginTop: 'var(--space-6)' }}>
              <label htmlFor="em">Email addresses</label>
              <textarea id="em" className="inp ta" rows={3} placeholder="ana@company.com, jon@company.com" value={emails} onChange={(e) => setEmails(e.target.value)} />
              <div className="help">Separate with commas or spaces.</div>
            </div>
          </>
        )}
        {err && <p className="help err" role="alert">{err}</p>}
        <div style={{ display: 'flex', gap: 'var(--space-3)', marginTop: 'var(--space-7)' }}>
          {step > 1 && <button className="btn" onClick={() => setStep(step - 1)}>Back</button>}
          <span className="spacer" />
          {step === 3 && <button className="btn ghost" disabled={busy} onClick={() => { setEmails(''); finish(); }}>Skip</button>}
          {step < 3 ? <button className="btn primary" onClick={() => setStep(step + 1)}>Continue</button>
            : <button className="btn primary" disabled={busy} onClick={finish}>{busy ? 'Setting up…' : 'Finish setup'}</button>}
        </div>
      </div>
    </main>
  );
}
