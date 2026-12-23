'use client';

import Link from 'next/link';
import { useLegacySitesResponse } from '@/features/contract';
import { ReefDay } from '@/features/reef-day';
import { deriveSiteStats } from '@/lib/site-stats';
import { SampleGallery } from '@/components/gallery/SampleGallery';

/**
 * The front door: one real day at four reefs, drawn and playable (docs/level-up.md), then the ways in and
 * the sample recordings. The instrument surface supplies the type and colour tokens.
 */
export default function LandingPage() {
  const { data: sitesData } = useLegacySitesResponse();
  const stats = deriveSiteStats(sitesData);

  return (
    <div data-surface="instrument" className="bg-ground font-body text-ink">
      <ReefDay headingLevel={1} />
      <div className="grid gap-x-12 gap-y-6 px-(--gutter) py-12 lg:grid-cols-[1fr_auto] lg:items-center">
        <p className="max-w-[62ch] text-lead text-pretty">
          Listen to real underwater recordings from reference reefs labelled by the researchers who recorded them, compare
          sites recorded at the same location, and see which reference recordings your own recording most resembles.
        </p>
        <nav aria-label="Ways in" className="flex flex-col text-body">
          {[
            { href: '/experience', label: 'Skip to analyzer' },
            { href: '/dashboard/map', label: `Explore the reference sites${sitesData ? ` (${stats.total})` : ' (—)'}` },
            { href: '/about', label: 'About' },
          ].map(({ href, label }) => (
            <Link key={href} href={href} className="flex min-h-11 items-center text-accent underline underline-offset-4 hover:decoration-2">
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="px-(--gutter) pb-16">
        <SampleGallery />
      </div>
    </div>
  );
}
