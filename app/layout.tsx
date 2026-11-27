import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = { title: 'Weekly Horse', description: 'Work, ordered.' };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500;600&display=swap" />
      </head>
      <body>
        <script dangerouslySetInnerHTML={{ __html: "try{var t=localStorage.getItem('weekly-horse:theme');if(t&&t!=='system')document.documentElement.setAttribute('data-theme',t)}catch(e){}" }} />
        {children}
      </body>
    </html>
  );
}
