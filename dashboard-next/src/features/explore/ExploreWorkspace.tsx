'use client';

import dynamic from 'next/dynamic';
import { useEffect, useId, useMemo, useRef, ViewTransition, type ReactNode } from 'react';
import { useReferenceSites, type ContractSite } from '@/features/contract';
import { AttributionFooter, InstrumentHeader } from '@/features/instrument';
import { Button, ErrorState, LoadingState, Sheet, Skeleton } from '@/features/ui';
import { CITATIONS } from '@/lib/citations';
import { AtlasHeader, useView } from './AtlasHeader';
import { Bench } from './Bench';
import { FilterRail } from './FilterRail';
import { InspectorPanel } from './InspectorPanel';
import { InspectorSheet, PEEK_HEIGHT_PX } from './InspectorSheet';
import { TableView } from './TableView';
import { activeFilterCount, filterSites, isHiddenByFilters } from './derive';
import { clusterSlug } from './ids';
import { recordedSiteIds } from './recordings';
import { useExploreStore } from './store';
import { DOCKED_INSPECTOR_QUERY, DOCKED_RAIL_QUERY, SHEET_RIGHT_QUERY, useMediaQuery } from './use-media-query';
import { sanitizeExploreState, useExploreActions, useExploreState, useFilters, useSelection } from './url-state';
import { clusterAnnouncement, selectionAnnouncement, showSitesButton } from './workspace-copy';

/**
 * ExploreWorkspace (06-01, UI-SPEC "Workspace layout"): the header over a two-column area, the Atlas in
 * the centre under its own header and the docked Inspector on the right. The tracer carries one lens
 * (place) and site marks only; plans 06-04 onward add the rail, the view and lens toggles, the table and
 * the Bench around it.
 *
 * 06-03 adds what makes the URL the whole view state and keeps selection from moving focus:
 * - two skip links (to the Atlas and to the Inspector) first in the tab order, and one polite live
 *   region that announces selections and notices (the control used keeps focus);
 * - `UrlCleanup`: once the contract has loaded, the URL is validated against it and cleaned with one
 *   history replace, and what was dropped is announced and shown in the Inspector;
 * - the attribution row under the 100dvh shell, reachable by page scroll: the citation, DOI and licence
 *   of every dataset in the contract.
 *
 * 06-11 makes the centre slot a choice of two views of the same filtered sites and selection: the Atlas
 * (`view=map`, the default) or the site table (`view=table`), swapped under a ViewTransition.
 *
 * `useReferenceSites` is the only data source. The map is loaded with next/dynamic (ssr: false) and
 * its loading fallback is a Skeleton in instrument tokens. The surface root is the server layout's,
 * not this component's, so overlays always have a stable node to portal into.
 */
const AtlasStage = dynamic(() => import('./AtlasStage').then((module) => module.AtlasStage), {
  ssr: false,
  loading: () => <Skeleton className="h-full w-full" />,
});

const SKIP_LINK =
  'sr-only focus:not-sr-only focus:fixed focus:start-3 focus:top-3 focus:z-50 focus:inline-flex focus:min-h-11 focus:items-center ' +
  'focus:bg-control focus:px-5 focus:text-body focus:font-semibold focus:text-on-control focus:focus-ring';

function SkipLink({ targetId, children }: { targetId: string; children: ReactNode }) {
  return (
    <a
      href={`#${targetId}`}
      className={SKIP_LINK}
      onClick={(event) => {
        // A fragment link only scrolls; the target is focused explicitly so keyboard users land in it.
        event.preventDefault();
        document.getElementById(targetId)?.focus();
      }}
    >
      {children}
    </a>
  );
}

/**
 * Announces a selection in the live region, whatever control made it. Never moves focus. A cluster reads
 * the number of sites that pass the filters (the count the hexagon shows), read at the moment the cluster
 * becomes selected: a later change of filters is announced by the rail, not by this component.
 */
function SelectionAnnouncer({ sites, filtered }: { sites: readonly ContractSite[]; filtered: readonly ContractSite[] }) {
  const { siteId, clusterId } = useSelection();
  const announce = useExploreStore((state) => state.announce);
  const setNotice = useExploreStore((state) => state.setNotice);
  const filteredRef = useRef(filtered);
  useEffect(() => {
    filteredRef.current = filtered;
  }, [filtered]);

  useEffect(() => {
    const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);
    let message: string | null = null;
    if (site !== undefined) {
      message = selectionAnnouncement(site);
    } else if (clusterId !== null) {
      const first = sites.find((candidate) => clusterSlug(candidate.region) === clusterId);
      if (first !== undefined) {
        const shown = filteredRef.current.filter((candidate) => clusterSlug(candidate.region) === clusterId).length;
        message = clusterAnnouncement(first.location_label, shown);
      }
    }
    if (message === null) return;
    announce(message);
    // A new selection replaces the notice about what the URL carried when it was opened.
    setNotice(null);
  }, [sites, siteId, clusterId, announce, setNotice]);
  return null;
}

/**
 * Once the contract has loaded, validate the URL against it and clean it with one replace
 * (UI-SPEC "Invalid values"). Runs once per loaded site list; the notices go to the Inspector and the
 * live region. Rendered after `SelectionAnnouncer`, so its announcement is the last one made.
 */
function UrlCleanup({
  sites,
  version,
  embedded,
}: {
  sites: readonly ContractSite[];
  version: number | undefined;
  /**
   * An embedded workspace has an in-memory URL, not the address bar, so it does not compare the query string against
   * `window.location` (that would be the host page's query). Without that comparison nothing is written for a URL that
   * is already valid, which matters because nuqs shares every write with every workspace on the page that uses the same key.
   */
  embedded: boolean;
}) {
  const [state] = useExploreState();
  const { applyPatch } = useExploreActions();
  const announce = useExploreStore((store) => store.announce);
  const setNotice = useExploreStore((store) => store.setNotice);
  const doneFor = useRef<readonly ContractSite[] | null>(null);

  useEffect(() => {
    if (doneFor.current === sites) return;
    doneFor.current = sites;
    const { patch, notices } = sanitizeExploreState(state, {
      sites,
      recorded: recordedSiteIds(),
      version,
      raw: embedded ? null : new URLSearchParams(window.location.search),
    });
    if (patch !== null) applyPatch(patch);
    if (notices.length > 0) {
      const text = notices.join(' ');
      setNotice(text);
      announce(text);
    }
  }, [sites, version, state, applyPatch, announce, setNotice, embedded]);
  return null;
}

/** The citation, DOI and licence of every dataset in the contract, ordered by dataset name. */
function AttributionRow({ sites }: { sites: readonly ContractSite[] }) {
  const datasets = useMemo(() => {
    const byId = new Map<string, { id: string; name: string; licence: string }>();
    for (const site of sites) {
      if (!byId.has(site.dataset_id)) byId.set(site.dataset_id, { id: site.dataset_id, name: site.dataset_name, licence: site.licence });
    }
    return [...byId.values()].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : a.id < b.id ? -1 : 1));
  }, [sites]);

  return (
    <section aria-label="Dataset attribution" className="border-rule bg-ground border-t px-(--gutter) py-8">
      <h2 className="type-eyebrow text-muted">Data sources</h2>
      <div className="mt-3 flex flex-col gap-3">
        {datasets.map((dataset) =>
          Object.hasOwn(CITATIONS, dataset.id) ? (
            <AttributionFooter key={dataset.id} citationId={dataset.id} />
          ) : (
            <p key={dataset.id} className="text-small text-muted">
              {dataset.name}. {dataset.licence}.
            </p>
          ),
        )}
      </div>
    </section>
  );
}

export interface ExploreWorkspaceProps {
  /**
   * Embedded mode (06-15), for the /dev/fixtures "Explore workspace" section: the page that hosts the workspace owns the
   * h1 and the skip links, so this mode renders neither (the visually hidden heading is an h2), leaves the attribution row
   * to the host, and fills its frame (`h-full`) instead of the viewport (`h-dvh`). Everything else is identical.
   */
  embedded?: boolean;
}

export function ExploreWorkspace({ embedded = false }: ExploreWorkspaceProps = {}) {
  const sites = useReferenceSites();
  const { siteId, clusterId, selectSite, selectCluster, clearSelection } = useSelection();
  const view = useView();
  const announcement = useExploreStore((state) => state.announcement);
  const announceSeq = useExploreStore((state) => state.announceSeq);
  const atlasId = useId();
  const inspectorId = useId();
  const list = sites.data;
  // A failed load with nothing to show (a failed background refresh never lands here while sites are on screen).
  const contractFailed = sites.error !== null && list === undefined;
  // A `site` that is not a contract site id is no selection (UrlCleanup removes it from the URL).
  const selectedId = list?.some((site) => site.site_id === siteId) ? siteId : null;
  // The filtered set is computed once per render pass and feeds the map, the count line and (later) the
  // table and the Inspector. Filtered-out sites are removed, not dimmed.
  const filters = useFilters();
  const filtered = useMemo(
    () => (list === undefined ? undefined : filterSites(list, filters, recordedSiteIds())),
    [list, filters],
  );
  const { clearFilters } = useExploreActions();
  // From 1024 px the Inspector is docked at the right; below it, it is the bottom sheet (D-03). The server renders the
  // docked layout and a tablet switches on the client.
  const dockedInspector = useMediaQuery(DOCKED_INSPECTOR_QUERY, true);
  // From 1280 px the filter rail is docked; below it the rail is behind the Filters button, in the Phase 4 Sheet (right from
  // 640 px, bottom below it). The docked copy stays mounted behind `hidden`, so its live-region announcements keep working.
  const railDocked = useMediaQuery(DOCKED_RAIL_QUERY, true);
  const sheetFromRight = useMediaQuery(SHEET_RIGHT_QUERY, true);
  const filtersOpen = useExploreStore((state) => state.filtersOpen);
  const setFiltersOpen = useExploreStore((state) => state.setFiltersOpen);
  const sheetSnap = useExploreStore((state) => state.sheetSnap);
  useEffect(() => {
    // A window grown past 1280 px while the sheet is open docks the rail; the sheet must not reopen when it shrinks again.
    if (railDocked && filtersOpen) setFiltersOpen(false);
  }, [railDocked, filtersOpen, setFiltersOpen]);
  // The first selection of the session opens the sheet at half height; after that it keeps the snap the visitor chose.
  const hasSelection = selectedId !== null || clusterId !== null;
  useEffect(() => {
    if (dockedInspector || !hasSelection) return;
    const { sheetOpenedOnce, markSheetOpened, setSheetSnap } = useExploreStore.getState();
    if (sheetOpenedOnce) return;
    setSheetSnap('half');
    markSheetOpened();
  }, [dockedInspector, hasSelection]);
  // A selected site the filters hide stays drawn, with its ring; it is in no count.
  const hiddenSelected =
    list !== undefined && filtered !== undefined && isHiddenByFilters(selectedId, filtered, list)
      ? list.find((site) => site.site_id === selectedId)
      : undefined;

  return (
    <>
      {embedded ? null : (
        <>
          <SkipLink targetId={atlasId}>Skip to Atlas</SkipLink>
          <SkipLink targetId={inspectorId}>Skip to Inspector</SkipLink>
        </>
      )}
      <div role="status" aria-live="polite" className="sr-only">
        {/* Keyed, so the same words announced again are new content and are read again. */}
        <span key={announceSeq}>{announcement}</span>
      </div>
      {railDocked ? null : (
        <Sheet side={sheetFromRight ? 'right' : 'bottom'} title="Filters" isOpen={filtersOpen} onOpenChange={setFiltersOpen}>
          <FilterRail variant="sheet" sites={list} filtered={filtered ?? []} filters={filters} failed={contractFailed} />
          {/* The Sheet has no action row, so the primary action closes it from a footer that sticks to the end of the scroll. */}
          <div className="bg-ground border-rule sticky bottom-0 -mx-6 mt-4 -mb-4 border-t px-6 py-3">
            <Button variant="primary" className="w-full" onPress={() => setFiltersOpen(false)}>
              {showSitesButton(filtered?.length)}
            </Button>
          </div>
        </Sheet>
      )}
      {list !== undefined ? (
        <>
          <SelectionAnnouncer sites={list} filtered={filtered ?? []} />
          <UrlCleanup sites={list} version={sites.version} embedded={embedded} />
        </>
      ) : null}
      <div className={`relative ${embedded ? 'h-full' : 'h-dvh'} grid grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)]`}>
        <div className="px-(--gutter) pt-3">
          {embedded ? <h2 className="sr-only">Explore: reference sites</h2> : <h1 className="sr-only">Explore: reference sites</h1>}
          <InstrumentHeader current="Explore" contractVersion={sites.version} siteCount={list?.length} />
        </div>
        <div className="flex min-h-0">
          {/* The rail stays when the contract fails (UI-SPEC "Error"): it says there is nothing to filter. */}
          <div className="border-rule hidden shrink-0 xl:block xl:border-e">
            <FilterRail sites={list} filtered={filtered ?? []} filters={filters} failed={contractFailed} />
          </div>
          {/* The sheet overlays the bottom of this column below 1024 px; the table (which scrolls inside itself) keeps clear of it. */}
          <div
            className="flex min-w-0 flex-1 flex-col"
            style={!dockedInspector && view === 'table' ? { paddingBottom: sheetSnap === 'half' ? '50dvh' : PEEK_HEIGHT_PX } : undefined}
          >
            <AtlasHeader
              shown={filtered?.length}
              total={list?.length}
              filtered={activeFilterCount(filters) > 0}
              sites={filtered}
              activeFilters={activeFilterCount(filters)}
            />
            {/* The centre slot (D-02): the Atlas or the site table, one at a time. The swap crossfades over --duration-view
                (200 ms; none under reduced motion, tokens.css). The map unmounts in the Table view; its camera survives
                in the URL. */}
            <ViewTransition key={view} enter="motion-view" exit="motion-view" update="none" default="none">
            {view === 'table' && filtered !== undefined && list !== undefined ? (
              <TableView id={atlasId} sites={filtered} total={list.length} selectedId={selectedId} />
            ) : (
            <section
              id={atlasId}
              tabIndex={-1}
              aria-label={view === 'map' ? 'Atlas' : 'Site table'}
              className="bg-ground focus-visible:focus-ring-inset relative min-h-0 flex-1"
            >
              <div className="absolute inset-0">
                {filtered !== undefined && view === 'map' ? (
                  <AtlasStage
                    sites={filtered}
                    selectedId={selectedId}
                    clusterId={clusterId}
                    hiddenSelected={hiddenSelected}
                    onSelect={selectSite}
                    onSelectCluster={selectCluster}
                    onClear={clearSelection}
                    onClearFilters={clearFilters}
                  />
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
            )}
            </ViewTransition>
            {/* The Bench strip (06-12): the selected site's real clip, from 1024 px up. DOM order: Atlas or Table, Bench, Inspector. */}
            <Bench sites={list ?? []} />
          </div>
          {dockedInspector ? (
            <aside
              id={inspectorId}
              tabIndex={-1}
              aria-label="Inspector"
              className="focus-visible:focus-ring-inset w-(--size-inspector-narrow) xl:w-(--size-inspector) shrink-0 bg-panel"
            >
              <InspectorPanel sites={list ?? []} />
            </aside>
          ) : null}
        </div>
        {dockedInspector ? null : <InspectorSheet id={inspectorId} sites={list ?? []} shown={filtered?.length} failed={contractFailed} />}
      </div>
      {list !== undefined && !embedded ? <AttributionRow sites={list} /> : null}
    </>
  );
}
