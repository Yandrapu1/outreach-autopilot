import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Outreach Autopilot',
  description: 'Cold-outreach pipeline backed by Neon PostgreSQL & GitHub Actions.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap"
        />
      </head>
      <body className="min-h-screen bg-ground text-ink selection:bg-accent-tint selection:text-accent">
        {children}
      </body>
    </html>
  );
}
