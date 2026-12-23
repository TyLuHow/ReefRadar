import type { Metadata } from 'next';
import { Hanken_Grotesk, Newsreader, Spline_Sans_Mono } from 'next/font/google';
import './globals.css';
import { ConditionalShell } from '@/components/layout/ConditionalShell';
import { ToastProvider } from '@/components/Toast';
import { SpeedInsights } from '@vercel/speed-insights/next';
import { Providers } from './providers';

/** The one type family set for every page: Newsreader for headlines and numerals, Hanken Grotesk for text, Spline Sans Mono for data. */
const newsreaderItalic = Newsreader({ subsets: ['latin'], style: 'italic', axes: ['opsz'], variable: '--font-newsreader-italic' });
const newsreaderRoman = Newsreader({ subsets: ['latin'], style: 'normal', axes: ['opsz'], variable: '--font-newsreader-roman' });
const hanken = Hanken_Grotesk({ subsets: ['latin'], variable: '--font-hanken' });
const splineMono = Spline_Sans_Mono({ subsets: ['latin'], variable: '--font-spline-mono' });

export const metadata: Metadata = {
  title: 'ReefRadar - Coral Reef Acoustic Health Analysis',
  description: 'Research instrument for listening to and comparing coral reef underwater acoustic recordings',
  keywords: ['coral reef', 'acoustic analysis', 'marine biology', 'AI', 'conservation'],
  authors: [{ name: 'ReefRadar' }],
  openGraph: {
    title: 'ReefRadar - Coral Reef Acoustic Health Analysis',
    description: 'Research instrument for listening to and comparing coral reef underwater acoustic recordings',
    type: 'website',
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`scroll-smooth ${newsreaderItalic.variable} ${newsreaderRoman.variable} ${hanken.variable} ${splineMono.variable}`}>
      <body className={`${hanken.className} bg-abyss text-bone`}>
        <Providers>
          <ConditionalShell>
            {children}
          </ConditionalShell>
          <ToastProvider />
        </Providers>
        <SpeedInsights />
      </body>
    </html>
  );
}
