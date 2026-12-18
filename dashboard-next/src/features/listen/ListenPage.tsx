'use client';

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
