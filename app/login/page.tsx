import Link from 'next/link';
export default function Login() {
  return (
    <main className="page stub" style={{ margin: '0 auto', paddingTop: 'var(--space-10)' }}>
      <h1>Welcome back</h1>
      <p className="sub">Sign in to your workspace.</p>
      <form style={{ display: 'grid', gap: 'var(--space-5)', marginTop: 'var(--space-7)' }}>
        <div className="field"><label htmlFor="e">Email</label><input id="e" className="inp" type="email" autoComplete="email" /></div>
        <div className="field"><label htmlFor="p">Password</label><input id="p" className="inp" type="password" autoComplete="current-password" /></div>
        <button className="btn primary" type="button" disabled>Sign in</button>
        <Link className="btn ghost" href="/">Continue with the demo workspace</Link>
      </form>
      <p className="stubnote">Screen S01 is routed. Real sign-in arrives with the backend pass.</p>
    </main>
  );
}
