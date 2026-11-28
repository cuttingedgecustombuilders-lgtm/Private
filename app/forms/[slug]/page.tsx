'use client';
import { use, useState } from 'react';
import { submitForm, useStore } from '@/lib/store';

export default function PublicForm({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = use(params);
  const s = useStore();
  const form = s.forms.find((f) => f.slug === slug);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [trap, setTrap] = useState('');
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  if (!form || !form.enabled) {
    return (
      <main className="authwrap"><div className="authcard card">
        <div className="brand" style={{ padding: 0, marginBottom: 'var(--space-5)' }}><span className="mark"><i /></span>Weekly Horse</div>
        <h1 className="ob">{form ? 'This form is closed' : "We can't find that form"}</h1>
        <p className="sub">{form ? 'It is not taking answers right now. Please check back later or contact the person who sent you the link.' : 'The link may be mistyped or the form may have been removed.'}</p>
      </div></main>
    );
  }
  const cols = s.columns.filter((c) => c.boardId === form.boardId);
  if (done) {
    return (
      <main className="authwrap"><div className="authcard card" role="status">
        <h1 className="ob">Thank you</h1>
        <p className="sub">Got it. The team has your answers and will pick it up from here.</p>
        <button className="btn" onClick={() => { setAnswers({}); setDone(false); }}>Send another</button>
      </div></main>
    );
  }
  const set = (k: string, v: string) => { setAnswers((a) => ({ ...a, [k]: v })); setError(''); };
  return (
    <main className="authwrap">
      <form className="authcard card" style={{ width: 'min(560px, 100%)' }} noValidate onSubmit={async (e) => {
        e.preventDefault(); setBusy(true);
        const r = await submitForm(slug, answers, trap); setBusy(false);
        if (r.ok) setDone(true); else setError(r.error);
      }}>
        <h1 className="ob">{form.title}</h1>
        <p className="sub">{form.intro}</p>
        <div style={{ display: 'grid', gap: 'var(--space-5)', marginTop: 'var(--space-6)' }}>
          {form.questions.map((q) => {
            const col = cols.find((c) => c.id === q.columnId);
            const id = `q-${q.columnId}`;
            const label = <label htmlFor={id}>{q.label}{q.required ? <span aria-hidden="true"> *</span> : <span className="opt2"> (optional)</span>}</label>;
            if (col?.type === 'status') {
              return <div className="field" key={id}>{label}<select id={id} className="inp" required={q.required} value={answers[q.columnId] ?? ''} onChange={(e) => set(q.columnId, e.target.value)}>
                <option value="">Choose one</option>{col.settings.labels?.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select></div>;
            }
            if (col?.type === 'long_text') {
              return <div className="field" key={id}>{label}<textarea id={id} className="inp ta" rows={5} maxLength={2000} aria-required={q.required} value={answers[q.columnId] ?? ''} onChange={(e) => set(q.columnId, e.target.value)} /></div>;
            }
            return <div className="field" key={id}>{label}<input id={id} className="inp" aria-required={q.required}
              type={col?.type === 'date' ? 'date' : col?.type === 'numbers' ? 'number' : 'text'} value={answers[q.columnId] ?? ''} onChange={(e) => set(q.columnId, e.target.value)} /></div>;
          })}
        </div>
        {/* honeypot: hidden from people, tempting to bots */}
        <div aria-hidden="true" style={{ position: 'absolute', left: -9999 }}><label>Leave this empty<input tabIndex={-1} autoComplete="off" value={trap} onChange={(e) => setTrap(e.target.value)} /></label></div>
        {error && <p className="help err" role="alert">{error}</p>}
        <button className="btn primary" type="submit" disabled={busy} style={{ marginTop: 'var(--space-6)' }}>{busy ? 'Sending…' : 'Send'}</button>
      </form>
    </main>
  );
}
