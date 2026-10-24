'use client';

import { useId } from 'react';
import type { ContractSite } from '@/features/contract';
import { EmptyState } from '@/features/ui';
import { useExploreStore } from './store';
import { useSelection } from './url-state';
import { SiteView } from './views/SiteView';

/**
 * InspectorPanel (06-01, UI-SPEC "Inspector"): one docked panel whose content follows the selection in
 * the URL. Provenance is always visible and nothing opens in a popup. The panel scrolls inside itself
 * (`tabindex="0"`, `role="region"`, labelled by its heading). Plan 06-06 builds the Overview and the
 * cluster and dataset views around the same swap; here an unselected panel shows the prompt, and a `site`
 * that is not a contract site id is treated as no selection. The workspace removes such a value from the
 * URL once (06-03) and the store's notice ("No site with the id ...") is shown above the prompt; plan
 * 06-06 moves that line into the Overview.
 */
export function InspectorPanel({ sites }: { sites: readonly ContractSite[] }) {
  const { siteId } = useSelection();
  const notice = useExploreStore((state) => state.notice);
  const headingId = useId();
  const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);

  return (
    <div role="region" tabIndex={0} aria-labelledby={headingId} className="h-full overflow-y-auto p-5 focus-visible:focus-ring-inset">
      {site !== undefined ? (
        <SiteView site={site} headingId={headingId} />
      ) : (
        <>
          <h2 id={headingId} className="sr-only">
            Inspector
          </h2>
          {notice !== null ? (
            <p data-testid="inspector-notice" className="mb-4 text-body text-ink">
              {notice}
            </p>
          ) : null}
          <EmptyState
            variant="inline"
            title="Select a site or a cluster."
            body="Choose a mark on the map, a row in the table, or a place in the filters to see its label and sources."
          />
        </>
      )}
    </div>
  );
}
