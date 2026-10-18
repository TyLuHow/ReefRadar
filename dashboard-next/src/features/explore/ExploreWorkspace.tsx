'use client';

import dynamic from 'next/dynamic';
import { useReferenceSites } from '@/features/contract';
import { InstrumentHeader } from '@/features/instrument';
import { ErrorState, LoadingState, Skeleton } from '@/features/ui';
import { InspectorPanel } from './InspectorPanel';
import { useSelection } from './url-state';

/**
 * ExploreWorkspace (06-01, UI-SPEC "Workspace layout"): the header over a two-column area, the Atlas in
 * the centre and the docked Inspector on the right. The tracer carries one lens (place) and site marks
 * only; plans 06-02 onward add the rail, the view and lens toggles, the table and the Bench around it.
 *
 * `useReferenceSites` is the only data source. The map is loaded with next/dynamic (ssr: false) and
 * its loading fallback is a Skeleton in instrument tokens. The surface root is the server layout's,
 * not this component's, so overlays always have a stable node to portal into.
 */
const AtlasStage = dynamic(() => import('./AtlasStage').then((module) => module.AtlasStage), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

export function ExploreWorkspace() {
  const sites = useReferenceSites();
  const { siteId, selectSite, clearSelection } = useSelection();
  const list = sites.data;
  // A `site` that is not a contract site id is no selection (06-03 adds the cleanup and the notice).
  const selectedId = list?.some((site) => site.site_id === siteId) ? siteId : null;

  return (
    <div className="h-dvh grid grid-rows-[auto_minmax(0,1fr)]">
      <div className="px-(--gutter) pt-3">
        <h1 className="sr-only">Explore: reference sites</h1>
        <InstrumentHeader current="Explore" contractVersion={sites.version} siteCount={list?.length} />
      </div>
      <div className="flex min-h-0">
        <section aria-label="Atlas" className="relative min-w-0 flex-1 bg-ground">
          <div className="absolute inset-0">
            {list !== undefined ? (
              <AtlasStage sites={list} selectedId={selectedId} onSelect={selectSite} onClear={clearSelection} />
            ) : sites.error !== null ? (
              <div className="p-5">
                <ErrorState
                  announce="status"
                  title="Sites could not be loaded."
                  body="Check your connection, then try again."
                  onRetry={() => void sites.refetch()}
                />
              </div>
            ) : (
              <div className="p-5 h-full">
                <LoadingState label="Loading sites…" className="h-full">
                  <Skeleton className="h-full min-h-48 w-full" />
                </LoadingState>
              </div>
            )}
          </div>
        </section>
        <aside aria-label="Inspector" className="w-(--size-inspector-narrow) xl:w-(--size-inspector) shrink-0 bg-panel">
          <InspectorPanel sites={list ?? []} />
        </aside>
      </div>
    </div>
  );
}
