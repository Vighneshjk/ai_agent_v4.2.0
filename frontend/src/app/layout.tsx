import type { Metadata } from 'next';
import { Inter, JetBrains_Mono } from 'next/font/google';
import '../styles/globals.css';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  variable: '--font-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'J.A.R.V.I.S — AI Agent v4.2.0',
  description:
    'Just A Rather Very Intelligent System — Your personal Iron Man AI assistant. Built with GPT-4o, voice recognition, and a holographic AR interface.',
  keywords: ['JARVIS', 'AI', 'Assistant', 'Iron Man', 'GPT-4', 'Voice AI'],
  authors: [{ name: 'Stark Industries' }],
  robots: 'noindex, nofollow',
  viewport: 'width=device-width, initial-scale=1',
  themeColor: '#00BFFF',
  icons: {
    icon: "data:image/svg+xml,<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100'><circle cx='50' cy='50' r='45' fill='%2300BFFF' opacity='0.8'/><text y='.9em' font-size='80' x='12'>J</text></svg>",
  },
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${inter.variable} ${jetbrainsMono.variable}`}>
      <head>
        <meta charSet="utf-8" />
        <meta name="color-scheme" content="dark" />
      </head>
      <body
        className="antialiased"
        style={{
          background: 'rgb(0, 5, 15)',
          fontFamily: 'var(--font-inter), system-ui, sans-serif',
          minHeight: '100vh',
          overflowX: 'hidden',
        }}
      >
        {children}
      </body>
    </html>
  );
}
