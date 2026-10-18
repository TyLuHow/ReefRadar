import { LoadingState, Skeleton } from '@/features/ui';

/**
 * The Suspense fallback of /explore (06-01): the final grid drawn in Skeleton blocks, so nothing shifts
 * when the workspace arrives. The header is 63 high, the Atlas fills the centre and the Inspector column
 * is its docked width. No shimmer: the wait is stated in words by LoadingState.
 */
export function WorkspaceSkeleton() {
  return (
    <div className="h-dvh grid grid-rows-[auto_1fr]" data-testid="workspace-skeleton">
      <div className="px-(--gutter) pt-3">
        <Skeleton className="h-[63px] w-full" />
      </div>
      <div className="flex min-h-0">
        <div className="flex-1 min-w-0 p-5">
          <LoadingState label="Loading sites…" className="h-full">
            <Skeleton className="h-full min-h-48 w-full" />
          </LoadingState>
        </div>
        <div className="hidden lg:block w-(--size-inspector) shrink-0 bg-panel p-5">
          <Skeleton on="panel" className="h-full w-full" />
        </div>
      </div>
    </div>
  );
}
