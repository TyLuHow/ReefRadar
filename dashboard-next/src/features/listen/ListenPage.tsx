'use client';

import { useEffect } from 'react';
import { useReferenceSites } from '@/features/contract';
import { AttributionFooter, InstrumentHeader } from '@/features/instrument';
import { FeaturedPlayer } from './FeaturedPlayer';

/**
 * The Listening Bench page (07-01, UI-SPEC "Route: /listen"): the instrument header, the featured real
 * recording on the band ground and the attribution footer. Later Phase 7 plans add the clip list, the
 * compare deck and the restoration ladder between the player and the footer.
 *
 * The contract chip reads its version and site count from `useReferenceSites` (the same source as the
 * Atlas), never typed here.
 */
export function ListenPage() {
  const sites = useReferenceSites();

  // Test-only hook (T-07-13): the offline band-filter probe is attached to window only in builds made with
  // NEXT_PUBLIC_E2E_HOOKS=1 (set by playwright.config.ts webServer.env, never on Vercel). The value is inlined at
  // build time, so without the flag the branch and its dynamic import are removed from the bundle.
  useEffect(() => {
    if (process.env.NEXT_PUBLIC_E2E_HOOKS !== '1') return;
    const scope = window as unknown as { __reefBandFilterProbe?: unknown };
    let cancelled = false;
    void import('@/features/instrument/band-filter-probe').then((probe) => {
      if (!cancelled) scope.__reefBandFilterProbe = probe.measureBandFilter;
    });
    return () => {
      cancelled = true;
      delete scope.__reefBandFilterProbe;
    };
  }, []);

  return (
    <div className="flex min-h-dvh flex-col">
      <div className="px-(--gutter) pt-3">
        <InstrumentHeader current="Listen" contractVersion={sites.version} siteCount={sites.data?.length} />
      </div>
      <main className="flex-1">
        <FeaturedPlayer />
      </main>
      <AttributionFooter className="px-(--gutter) py-6" />
    </div>
  );
}
