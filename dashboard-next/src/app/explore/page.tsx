import { Suspense } from 'react';
import { ExploreWorkspace } from '@/features/explore/ExploreWorkspace';
import { WorkspaceSkeleton } from '@/features/explore/WorkspaceSkeleton';

/**
 * /explore (06-01): the workspace route. The client workspace reads the URL through nuqs, which reads
 * useSearchParams, so it sits under Suspense with a skeleton shaped like the final grid.
 */
export default function ExplorePage() {
  return (
    <Suspense fallback={<WorkspaceSkeleton />}>
      <ExploreWorkspace />
    </Suspense>
  );
}
