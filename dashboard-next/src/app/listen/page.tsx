import { Suspense } from 'react';
import { ListenPage } from '@/features/listen';

/**
 * /listen (07-01): the Listening Bench. The client page reads the URL through nuqs (mounted in the layout),
 * which reads useSearchParams, so it sits under Suspense. The fallback reserves the hero's height
 * (UI-SPEC "Loading"), so nothing shifts when the player arrives.
 */
export default function ListenRoute() {
  return (
    <Suspense
      fallback={
        <div data-testid="listen-skeleton" className="bg-band min-h-dvh">
          <div className="h-[240px] sm:h-[360px] lg:h-[440px]" />
        </div>
      }
    >
      <ListenPage />
    </Suspense>
  );
}
