'use client';

import clsx from 'clsx';
import { Menu as MenuIcon } from 'lucide-react';
import Link from 'next/link';
import { useId, useState } from 'react';
import { Button, Sheet } from '@/features/ui';

/**
 * InstrumentHeader (DS-05, ATLAS-08, UI-SPEC "Navigation"): the wordmark, the four destinations, a
 * contract chip and a 3 px heavy rule under them. Shared by the four compositions and the Atlas.
 *
 * The destinations are real links with trailing slashes. Listen points at the Listening Bench (/listen,
 * Phase 7), Analyze at its existing surface (/dashboard/analyze) until Phase 9 replaces it, and Methods points at
 * /about until Phase 13. Compare is not a destination: comparison is a Bench mode on Explore from
 * Phase 7. The hrefs are constants, never built from data or the URL. The current destination is
 * marked `aria-current="page"`, in the accent colour with a 2 px underline. The chip reads
 * "Contract v{version} · {n} sites" from props the caller computed from the contract (a loading
 * contract reads "Contract loading"); nothing here is a typed figure.
 *
 * Responsive (UI-SPEC "Responsive behaviour summary"): from 1024 px the links and the chip show; from
 * 640 to 1023 px the links stay and the chip is hidden; below 640 px the links collapse into a 44 x 44
 * Menu button that opens the Phase 4 Sheet (focus moves in and is trapped, Escape, the close button and
 * a scrim press dismiss it, focus returns to the button). Choosing a link closes the sheet first. The
 * wordmark is a paragraph,
 * not a heading, so the page outline belongs to the composition's own headline. Classes are joined
 * with `clsx`, not `cn`, because tailwind-merge 2.x predates Tailwind 4's custom size names (see Button.tsx).
 */

export const INSTRUMENT_DESTINATIONS = ['Listen', 'Explore', 'Analyze', 'Methods'] as const;
export type InstrumentDestination = (typeof INSTRUMENT_DESTINATIONS)[number];

/** Where each destination goes (trailing slash: next.config.js sets trailingSlash). Constants only. */
export const INSTRUMENT_HREFS: Record<InstrumentDestination, string> = {
  Listen: '/listen/',
  Explore: '/explore/',
  Analyze: '/dashboard/analyze/',
  Methods: '/about/',
};

export interface InstrumentHeaderProps {
  current: InstrumentDestination;
  /** The contract version in use, from the contract hooks. */
  contractVersion?: number | string;
  /** How many reference sites the contract holds, counted from the sites artifact. */
  siteCount?: number;
}

/** "Contract v1 · 12 sites"; "1 site" for one; "Contract loading" until the contract has arrived. */
export function contractChipText(contractVersion: number | string | undefined, siteCount: number | undefined): string {
  if (contractVersion === undefined || siteCount === undefined) return 'Contract loading';
  return `Contract v${contractVersion} · ${siteCount} ${siteCount === 1 ? 'site' : 'sites'}`;
}

const LINK = 'inline-flex min-h-11 min-w-11 items-center justify-center text-body underline-offset-8 hover:underline';
const CURRENT = 'text-accent font-semibold underline decoration-2';
// The sheet's rows: 56 px tall, full width, the same current-item treatment as the inline links.
const MENU_ROW = 'flex min-h-14 w-full items-center border-b border-rule text-body underline-offset-8 hover:underline';

export function InstrumentHeader({ current, contractVersion, siteCount }: InstrumentHeaderProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const chip = contractChipText(contractVersion, siteCount);
  const closeMenu = () => setMenuOpen(false);

  return (
    <header>
      <div className="flex flex-wrap items-center gap-x-8 gap-y-2 pb-3">
        <p className="font-numeral text-title font-semibold">ReefRadar</p>
        {/* Below 640 px the links live in the Menu sheet. */}
        <nav aria-label="Primary" className="flex flex-wrap items-center gap-x-6 max-sm:hidden">
          {INSTRUMENT_DESTINATIONS.map((destination) => {
            const isCurrent = destination === current;
            return (
              <Link
                key={destination}
                href={INSTRUMENT_HREFS[destination]}
                aria-current={isCurrent ? 'page' : undefined}
                className={clsx(LINK, isCurrent ? CURRENT : 'text-ink')}
              >
                {destination}
              </Link>
            );
          })}
        </nav>
        {/* The chip is hidden below 1024 px (it is repeated inside the Menu sheet on a phone). */}
        {/* "Contract loading" becomes the version and site count when the data arrives: the box is wide enough for both and the text sits at its end, so nothing moves. */}
        <p className="font-data text-eyebrow text-muted ms-auto min-w-[28ch] text-end max-lg:hidden">{chip}</p>
        <Sheet
          side="right"
          title="Menu"
          isOpen={menuOpen}
          onOpenChange={setMenuOpen}
          trigger={
            <Button
              variant="icon"
              aria-label="Menu"
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              className="ms-auto sm:hidden"
            >
              <MenuIcon aria-hidden="true" size={24} />
            </Button>
          }
        >
          <div id={menuId} className="flex flex-col gap-6">
            <nav aria-label="Primary">
              {INSTRUMENT_DESTINATIONS.map((destination) => {
                const isCurrent = destination === current;
                return (
                  <Link
                    key={destination}
                    href={INSTRUMENT_HREFS[destination]}
                    aria-current={isCurrent ? 'page' : undefined}
                    // Close first; the navigation that follows then finds no open modal to unwind.
                    onClick={closeMenu}
                    className={clsx(MENU_ROW, isCurrent ? CURRENT : 'text-ink')}
                  >
                    {destination}
                  </Link>
                );
              })}
            </nav>
            <p className="font-data text-eyebrow text-muted">{chip}</p>
            <Link href={INSTRUMENT_HREFS.Methods} onClick={closeMenu} className="text-body text-accent underline underline-offset-4">
              Methods and limits
            </Link>
          </div>
        </Sheet>
      </div>
      <div aria-hidden="true" className="rule-top-heavy" />
    </header>
  );
}
