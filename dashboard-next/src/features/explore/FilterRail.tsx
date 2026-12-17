'use client';

import { Locate } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import { DisclosureGroup } from 'react-aria-components';
import type { ContractSite } from '@/features/contract';
import { ProvenanceChip, type WhyPanelData } from '@/features/instrument';
import { Button, HABITAT_STATUSES, LoadingState, STATUS_LABELS, Skeleton, StatusMark, type HabitatStatus } from '@/features/ui';
import { RESTORATION_LADDER, activeFilterCount, deriveClusters, facetCounts, facetValues } from './derive';
import { useLens, useView } from './AtlasHeader';
import { FacetCard, PresetRow, type FacetValue } from './FacetCard';
import { CLUSTER_FIT_MAX_ZOOM, FIT_PADDING } from './geometry';
import { useExploreStore } from './store';
import { useExploreActions, type EvidenceValue, type FacetId, type FilterState } from './url-state';
import { clearedAnnouncement, filtersAnnouncement, showingLine } from './workspace-copy';

/**
 * FilterRail (06-04, UI-SPEC "Filter rail"): the docked 288 px rail. A header ("Showing {k} of {N}
 * sites" and, while a filter is active, Clear filters) over four facet cards: Status and restoration
 * stage, Place, Dataset and Evidence. Every value, label and count is computed from the contract sites
 * and the audio manifest; nothing is typed. Choosing values writes the URL (history replace) and the
 * map and the count line narrow together because they read the same URL state.
 *
 * Loading (`sites` undefined) is five skeleton rows per card with "Loading filters…"; a contract with no
 * sites says "No sites to show.". A change of filter is announced once in the workspace live region.
 */

export interface FilterRailProps {
  /** The full contract sites; undefined while the contract loads. */
  sites: readonly ContractSite[] | undefined;
  /** The sites that pass the filters. */
  filtered: readonly ContractSite[];
  filters: FilterState;
  /**
   * `docked` (default) is the 288 px `aside` at 1280 px and up. `sheet` (06-13) is the same header and cards in a plain
   * `div` inside the Filters sheet below 1280 px: the sheet names the region, and the docked copy, which stays mounted
   * behind `hidden`, keeps announcing filter changes.
   */
  variant?: 'docked' | 'sheet';
  /**
   * The contract could not be loaded and there are no sites. The rail stays where it is (UI-SPEC "Error: rail and header
   * stay") and says there is nothing to filter, instead of a skeleton that would never fill.
   */
  failed?: boolean;
}

const CARD_TITLES: Record<FacetId, string> = {
  status: 'Status and restoration stage',
  place: 'Place',
  dataset: 'Dataset',
  evidence: 'Evidence',
};

const CARD_ORDER: readonly FacetId[] = ['status', 'place', 'dataset', 'evidence'];

const SKELETON_ROWS = 5;

/** The dashed mark of a location-only site (the MarkLayer encoding): ground fill, dashed ink stroke, no status colour. */
function LocationOnlyMark() {
  return (
    <svg width={20} height={20} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0">
      <circle cx={8} cy={8} r={6} className="fill-ground stroke-ink" strokeWidth={2} strokeDasharray="3 2" />
    </svg>
  );
}

/** A solid acoustic-reference mark: the same circle, filled with ink. */
function AcousticMark() {
  return (
    <svg width={20} height={20} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0">
      <circle cx={8} cy={8} r={6} className="fill-ink stroke-ground" strokeWidth={1} />
    </svg>
  );
}

/** What a card's chip opens: only facts read from the sites; anything a facet cannot say stays "Not recorded" with its reason. */
function panelFor(facet: FacetId, sites: readonly ContractSite[]): WhyPanelData {
  const names = [...new Set(sites.map((site) => site.dataset_name))].sort().join(', ');
  const licences = [...new Set(sites.map((site) => site.licence))].sort().join(', ');
  const base: WhyPanelData = {
    datasetName: names === '' ? null : names,
    licence: licences === '' ? null : licences,
    doiNote: 'Each dataset has its own DOI; open a site in the Inspector to read it.',
  };
  if (facet === 'status') {
    return {
      ...base,
      assignedBy: 'The authors of each dataset',
      definition: 'Each site carries its own dataset’s label and definition; open a site in the Inspector to read them.',
    };
  }
  return { ...base, definition: 'This card groups sites; it does not assign a label.' };
}

function FilterRailLoading() {
  return (
    <LoadingState label="Loading filters…">
      {CARD_ORDER.map((facet) => (
        <div key={facet} className="flex flex-col gap-2">
          <p className="type-eyebrow text-muted px-2">{CARD_TITLES[facet]}</p>
          {Array.from({ length: SKELETON_ROWS }, (_, index) => (
            <Skeleton key={index} on="panel" className="h-11 w-full" />
          ))}
        </div>
      ))}
    </LoadingState>
  );
}

/** Announces each change of filter once ("Showing k of N sites." or "Filters cleared. N sites shown."). */
function FilterAnnouncer({ filters, shown, total }: { filters: FilterState; shown: number; total: number }) {
  const announce = useExploreStore((state) => state.announce);
  const key = JSON.stringify(filters);
  const previous = useRef(key);
  const wasActive = useRef(activeFilterCount(filters) > 0);
  useEffect(() => {
    const active = activeFilterCount(filters) > 0;
    if (previous.current !== key) {
      announce(wasActive.current && !active ? clearedAnnouncement(total) : filtersAnnouncement(shown, total));
    }
    previous.current = key;
    wasActive.current = active;
  }, [key, filters, shown, total, announce]);
  return null;
}

function toggled<T extends string>(current: readonly T[], value: T): T[] {
  return (current.includes(value) ? current.filter((item) => item !== value) : [...current, value]).sort();
}

export function FilterRail({ sites, filtered, filters, variant = 'docked', failed = false }: FilterRailProps) {
  const { setFacet, setFacetMode, clearFilters } = useExploreActions();
  const requestCamera = useExploreStore((state) => state.requestCamera);
  const lens = useLens();
  const view = useView();

  const counts = useMemo(() => {
    if (sites === undefined) return null;
    return Object.fromEntries(CARD_ORDER.map((facet) => [facet, facetCounts(sites, filters, facet)])) as Record<FacetId, Map<string, number>>;
  }, [sites, filters]);

  const rows = useMemo(() => {
    if (sites === undefined || counts === null) return null;
    const withCounts = (facet: FacetId, mark?: (id: string) => FacetValue['mark']): FacetValue[] =>
      facetValues(sites, facet).map((row) => ({ ...row, mark: mark?.(row.id), count: counts[facet].get(row.id) ?? 0 }));
    const status = withCounts('status', (id) => <StatusMark status={id as HabitatStatus} size={20} className="shrink-0" />);
    const unknown = status.find((value) => value.id === 'unknown');
    if (unknown !== undefined) unknown.note = 'No health status is assigned to these sites; see each site\'s status basis.';
    const evidence = withCounts('evidence', (id) =>
      id === 'location_only' ? <LocationOnlyMark /> : id === 'acoustic_reference' ? <AcousticMark /> : undefined,
    );
    return {
      status,
      place: withCounts('place'),
      dataset: withCounts('dataset'),
      position: evidence.filter((value) => value.id === 'acoustic_reference' || value.id === 'location_only'),
      audio: evidence.filter((value) => value.id === 'has_recording' || value.id === 'no_recording'),
    };
  }, [sites, counts]);

  const ladderSelected =
    !filters.statusExclude &&
    filters.status.length === RESTORATION_LADDER.length &&
    RESTORATION_LADDER.every((status) => filters.status.includes(status));
  const ladderCount = counts === null ? 0 : RESTORATION_LADDER.reduce((sum, status) => sum + (counts.status.get(status) ?? 0), 0);

  const toggleLadder = () => {
    if (ladderSelected) {
      setFacet('status', []);
      return;
    }
    if (filters.statusExclude) setFacetMode('status', false);
    setFacet('status', [...RESTORATION_LADDER]);
  };

  const toggleStatus = (id: string) => {
    const status = id as HabitatStatus;
    setFacet('status', HABITAT_STATUSES.filter((value) => (value === status ? !filters.status.includes(value) : filters.status.includes(value))));
  };

  // "Fly to {Place}": fit the place's bounds over every contract site of it (not only the filtered ones), so the
  // button works whatever the filters say. The cluster selection is not touched.
  const flyTo = (slug: string) => {
    const cluster = deriveClusters(sites ?? []).find((candidate) => candidate.slug === slug);
    if (cluster === undefined) return;
    requestCamera({ kind: 'fit-bounds', bounds: cluster.bounds, padding: FIT_PADDING, maxZoom: CLUSTER_FIT_MAX_ZOOM });
  };

  const chipFor = (facet: FacetId, kind: 'label' | 'source', text: string) =>
    sites === undefined ? null : <ProvenanceChip kind={kind} text={text} panel={panelFor(facet, sites)} />;

  let body;
  if (sites === undefined && failed) {
    body = <p className="text-body text-muted px-2">No sites to show.</p>;
  } else if (sites === undefined || rows === null) {
    body = <FilterRailLoading />;
  } else if (sites.length === 0) {
    body = <p className="text-body text-muted px-2">No sites to show.</p>;
  } else {
    body = (
      <DisclosureGroup allowsMultipleExpanded defaultExpandedKeys={['status', 'place']} className="flex flex-col">
        <FacetCard
          id="status"
          title={CARD_TITLES.status}
          chip={chipFor('status', 'label', 'Labels assigned by dataset authors')}
          preface={<PresetRow facet="status" presetId="ladder" label="Restoration ladder only" count={ladderCount} selected={ladderSelected} onToggle={toggleLadder} />}
          values={rows.status}
          selected={filters.status}
          exclude={filters.statusExclude}
          onToggle={toggleStatus}
          onModeChange={(exclude) => setFacetMode('status', exclude)}
        />
        <FacetCard
          id="place"
          title={CARD_TITLES.place}
          chip={chipFor('place', 'source', 'Sites grouped by recording location')}
          values={rows.place}
          selected={filters.place}
          exclude={filters.placeExclude}
          onToggle={(id) => setFacet('place', toggled(filters.place, id))}
          onModeChange={(exclude) => setFacetMode('place', exclude)}
          // "Fly to" moves the map camera: absent (not disabled) in the sound lens, which has a fixed frame, and in the
          // Table view, which has no map.
          rowAction={
            view === 'map' && lens === 'place'
              ? (value) => (
                  <Button variant="icon" aria-label={`Fly to ${value.label}`} onPress={() => flyTo(value.id)} data-fly-to={value.id}>
                    <Locate size={20} strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                )
              : undefined
          }
        />
        <FacetCard
          id="dataset"
          title={CARD_TITLES.dataset}
          chip={chipFor('dataset', 'source', 'Dataset, DOI and licence in the Inspector')}
          values={rows.dataset}
          selected={filters.dataset}
          exclude={filters.datasetExclude}
          onToggle={(id) => setFacet('dataset', toggled(filters.dataset, id))}
          onModeChange={(exclude) => setFacetMode('dataset', exclude)}
        />
        <FacetCard
          id="evidence"
          title={CARD_TITLES.evidence}
          chip={chipFor('evidence', 'source', 'Evidence available in this contract')}
          groups={[
            { title: 'Acoustic position', values: rows.position },
            { title: 'Audio', values: rows.audio },
          ]}
          selected={filters.evidence}
          exclude={filters.evidenceExclude}
          onToggle={(id) => setFacet('evidence', toggled(filters.evidence, id as EvidenceValue))}
          onModeChange={(exclude) => setFacetMode('evidence', exclude)}
        />
      </DisclosureGroup>
    );
  }

  const active = activeFilterCount(filters) > 0;
  const content = (
    <>
      {sites !== undefined && variant === 'docked' ? <FilterAnnouncer filters={filters} shown={filtered.length} total={sites.length} /> : null}
      <div className="flex flex-col gap-4">
        {sites !== undefined ? (
          <div className="flex flex-col items-start gap-2">
            <p data-showing-line="" className="text-body font-semibold">
              {showingLine(filtered.length, sites.length)}
            </p>
            {active ? (
              <Button variant="quiet" onPress={clearFilters}>
                Clear filters
              </Button>
            ) : null}
          </div>
        ) : null}
        {body}
      </div>
    </>
  );
  if (variant === 'sheet') return <div data-filter-rail="sheet">{content}</div>;
  return (
    <aside aria-label="Filters" className="w-(--size-rail) h-full shrink-0 overflow-y-auto bg-panel p-5">
      {content}
    </aside>
  );
}
