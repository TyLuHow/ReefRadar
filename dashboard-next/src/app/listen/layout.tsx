import type { Metadata } from 'next';
import { Archivo_Black, Hanken_Grotesk, Newsreader, Spline_Sans_Mono } from 'next/font/google';
import { NuqsAdapter } from 'nuqs/adapters/next/app';

/**
 * Layout for the /listen Listening Bench (07-01), a copy of the /explore layout.
 *
 * The instrument typefaces are called here and nowhere else in the public routes: next/font only
 * emits the @font-face rules, preload links and variable classes for the routes that render a layout
 * calling it, so legacy routes download none of these files. The calls and variable names are the
 * ones app/dev/layout.tsx makes (the names tokens.css reads).
 *
 * The surface root is rendered here, by the server, and not inside the suspended client workspace:
 * overlays (Sheet, Dialog, Tooltip) portal into [data-surface="instrument"], and a root that lived in
 * a prerendered fallback the client discards would leave them mounted into a detached node (04-10).
 * `data-listen` is the scope attribute of the Listening Bench's own token remap (UI-SPEC A-18; the remap
 * itself lands in 07-07). It carries no direction attribute: the Atlas direction is the default for the surface (tokens.css),
 * and the semantic-token scanner keeps the direction attribute out of everything but the switcher.
 *
 * NuqsAdapter is mounted here only, so legacy routes never get nuqs's history patch. It reads
 * useSearchParams, so the page puts the workspace under Suspense.
 */
const newsreaderItalic = Newsreader({
  subsets: ['latin'],
  style: 'italic',
  axes: ['opsz'],
  variable: '--font-newsreader-italic',
});

const newsreaderRoman = Newsreader({
  subsets: ['latin'],
  style: 'normal',
  axes: ['opsz'],
  variable: '--font-newsreader-roman',
  preload: false,
});

const hanken = Hanken_Grotesk({
  subsets: ['latin'],
  variable: '--font-hanken',
});

const splineMono = Spline_Sans_Mono({
  subsets: ['latin'],
  variable: '--font-spline-mono',
});

const archivoBlack = Archivo_Black({
  subsets: ['latin'],
  weight: '400',
  variable: '--font-archivo-black',
  preload: false,
});

// A public route: no robots restriction.
export const metadata: Metadata = {
  title: 'Listen to reef recordings | ReefRadar',
};

export default function ListenLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const fontVariables = [
    newsreaderItalic.variable,
    newsreaderRoman.variable,
    hanken.variable,
    splineMono.variable,
    archivoBlack.variable,
  ].join(' ');

  return (
    <div data-surface="instrument" data-listen="" className={`${fontVariables} min-h-dvh bg-ground text-ink font-body`}>
      <NuqsAdapter>{children}</NuqsAdapter>
    </div>
  );
}
