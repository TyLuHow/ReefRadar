'use client';

import { startTransition, useId, useMemo, useState, ViewTransition, type ReactNode } from 'react';
import type { ContractSite } from '@/features/contract';
import { deriveClusters, filterSites } from './derive';
import { focusElement, useFocusKeeper } from './focus';
import { recordedSiteIds } from './recordings';
import { useFilters, useSelection } from './url-state';
import { ClusterView } from './views/ClusterView';
import { DatasetView } from './views/DatasetView';
import { OverviewView } from './views/OverviewView';
import { SiteView } from './views/SiteView';

/**
 * InspectorPanel (06-01, UI-SPEC "Inspector"): one docked panel whose content follows the selection in
 * the URL. Provenance is always visible and nothing opens in a popup. The panel scrolls inside itself
 * (`tabindex="0"`, `role="region"`, labelled by its heading).
 *
 * Which view shows (06-06, 06-08): a selected site shows the Site view; a dataset opened from the
 * Overview shows the Dataset view; a selected cluster shows the Cluster view; anything else shows the
 * Overview. A `site` or `cluster` that is not in the contract is treated as no selection: the workspace
 * removes it from the URL once (06-03) and the store's notice ("No site with the id ...") is shown at
 * the top of the Overview.
 *
 * The open dataset is transient state (not in the URL) and is dropped whenever the site or the cluster
 * changes, so a selection always wins over a dataset the visitor had open.
 */
export function InspectorPanel({ sites }: { sites: readonly ContractSite[] }) {
  const { siteId, clusterId, clearSelection } = useSelection();
  const headingId = useId();
  const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);
  const filters = useFilters();
  const clusters = useMemo(() => deriveClusters(sites), [sites]);
  const filtered = useMemo(() => filterSites(sites, filters, recordedSiteIds()), [sites, filters]);
  const cluster = clusterId === null ? undefined : clusters.find((candidate) => candidate.slug === clusterId);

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
    view = <SiteView site={site} sites={sites} headingId={headingId} />;
  } else if (datasetId !== null) {
    viewKey = `dataset:${datasetId}`;
    view = <DatasetView sites={sites} datasetId={datasetId} headingId={headingId} onBack={backToOverview} />;
  } else if (cluster !== undefined) {
    viewKey = `cluster:${cluster.slug}`;
    view = <ClusterView cluster={cluster} filtered={filtered} headingId={headingId} />;
  } else {
    viewKey = 'overview';
    view = <OverviewView headingId={headingId} onOpenDataset={openDataset} />;
  }

  // "Clear selection", "Back to ...", a row of the mini-table: these replace the view they sit in, and the focused
  // control with it. The new view's heading takes the focus. (NearestSites puts it on the same row first.)
  const keeper = useFocusKeeper(() => focusElement(document.getElementById(headingId)));

  return (
    <div {...keeper} role="region" tabIndex={0} aria-labelledby={headingId} className="h-full overflow-y-auto p-5 focus-visible:focus-ring-inset">
      {/* The content crossfades over --duration-view (200 ms; none under reduced motion, tokens.css). */}
      <ViewTransition key={viewKey} enter="motion-view" exit="motion-view" update="none" default="none">
        {view}
      </ViewTransition>
    </div>
  );
}
