'use client';

import { startTransition, useId, useState, ViewTransition, type ReactNode } from 'react';
import type { ContractSite } from '@/features/contract';
import { useSelection } from './url-state';
import { DatasetView } from './views/DatasetView';
import { OverviewView } from './views/OverviewView';
import { SiteView } from './views/SiteView';

/**
 * InspectorPanel (06-01, UI-SPEC "Inspector"): one docked panel whose content follows the selection in
 * the URL. Provenance is always visible and nothing opens in a popup. The panel scrolls inside itself
 * (`tabindex="0"`, `role="region"`, labelled by its heading).
 *
 * Which view shows (06-06): a selected site shows the Site view; a dataset opened from the Overview
 * shows the Dataset view; anything else shows the Overview. A `site` that is not a contract site id is
 * treated as no selection: the workspace removes it from the URL once (06-03) and the store's notice
 * ("No site with the id ...") is shown at the top of the Overview. A selected cluster shows the Overview
 * until plan 06-08 adds the Cluster view in the marked slot.
 *
 * The open dataset is transient state (not in the URL) and is dropped whenever the site or the cluster
 * changes, so a selection always wins over a dataset the visitor had open.
 */
export function InspectorPanel({ sites }: { sites: readonly ContractSite[] }) {
  const { siteId, clusterId, clearSelection } = useSelection();
  const headingId = useId();
  const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);

  // Drop the open dataset when the selection changes (adjusting state while rendering, not in an effect).
  const selectionKey = `${siteId ?? ''}|${clusterId ?? ''}`;
  const [datasetId, setDatasetId] = useState<string | null>(null);
  const [seenSelection, setSeenSelection] = useState(selectionKey);
  if (seenSelection !== selectionKey) {
    setSeenSelection(selectionKey);
    setDatasetId(null);
  }

  const openDataset = (id: string) => startTransition(() => setDatasetId(id));
  const backToOverview = () => {
    startTransition(() => setDatasetId(null));
    clearSelection();
  };

  let view: ReactNode;
  let viewKey: string;
  if (site !== undefined) {
    viewKey = `site:${site.site_id}`;
    view = <SiteView site={site} headingId={headingId} />;
  } else if (datasetId !== null) {
    viewKey = `dataset:${datasetId}`;
    view = <DatasetView sites={sites} datasetId={datasetId} headingId={headingId} onBack={backToOverview} />;
  } else {
    // 06-08 inserts the Cluster view here for a known `clusterId`.
    viewKey = 'overview';
    view = <OverviewView headingId={headingId} onOpenDataset={openDataset} />;
  }

  return (
    <div role="region" tabIndex={0} aria-labelledby={headingId} className="h-full overflow-y-auto p-5 focus-visible:focus-ring-inset">
      {/* The content crossfades over --duration-view (200 ms; none under reduced motion, tokens.css). */}
      <ViewTransition key={viewKey} enter="motion-view" exit="motion-view" update="none" default="none">
        {view}
      </ViewTransition>
    </div>
  );
}
