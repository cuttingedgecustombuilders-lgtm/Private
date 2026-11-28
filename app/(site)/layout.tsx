import Link from 'next/link';

// Public pages: no sidebar, no sign-in needed.
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="site">
      <header className="sitehead">
        <Link href="/welcome" className="brand" style={{ padding: 0 }}><span className="mark"><i /></span>Weekly Horse</Link>
        <nav aria-label="Site" className="sitenav">
          <Link href="/pricing">Pricing</Link>
          <Link href="/login">Sign in</Link>
          <Link href="/login?mode=up" className="btn primary sm">Start free</Link>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="sitefoot">
        <span>© Weekly Horse</span>
        <nav aria-label="Footer"><Link href="/pricing">Pricing</Link><Link href="/login">Sign in</Link></nav>
      </footer>
    </div>
  );
}
