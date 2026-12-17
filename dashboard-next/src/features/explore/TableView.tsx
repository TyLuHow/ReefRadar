'use client';

import { useQueryStates } from 'nuqs';
import { Fragment, useEffect, useMemo, type PointerEvent } from 'react';
import type { ContractSite } from '@/features/contract';
import { DataTable, type DataTableColumn, type DataTableSort } from '@/features/instrument';
import { HABITAT_STATUSES, STATUS_LABELS, StatusMark } from '@/features/ui';
import { LocationOnlyMark } from './LocationOnlyMark';
import { recordedSiteIds } from './recordings';
import { useExploreStore } from './store';
import { SORT_COLUMNS, exploreParsers, useExploreActions, type SortColumn, type SortState } from './url-state';

/**
 * TableView (06-11, UI-SPEC "Table view", ATLAS-06, D-02): the Phase 4 DataTable fed the same filtered
 * sites and the same selection as the Atlas. Seven columns in the order of `SORT_COLUMNS`; every cell is
 * React text from a contract field or the audio manifest (T-06-11-02), nothing is HTML.
 *
 * Choosing a row (a click or Enter) selects the site and navigates nowhere: the Inspector, the Bench and
 * the map ring follow through the URL's `site` key like any other selection surface. Space toggles the
 * selection, so Space on the selected row clears it.
 *
 * The sort lives in the URL (`sort={column}:{asc|desc}`, a history replace, the default `site:asc` omitted)
 * and DataTable is controlled by it. The URL parser allowlists the column (T-06-11-01); `descriptorToSort`
 * refuses anything else too. Hovering a row sets the shared hovered id, which rings the same site's mark on
 * the map and gives the row the panel-hover treatment (`data-force-hover`, the same variant the pointer
 * hover uses) when the hover came from the mark.
 */

export interface TableViewProps {
  /** The id the workspace's "Skip to Atlas" link targets: the table takes the Atlas's place in the centre slot. */
  id?: string;
  /** The sites that pass the filters: exactly the sites the map draws. */
  sites: readonly ContractSite[];
  /** Sites in the contract. */
  total: number;
  /** The selected site id, when it is a contract site. */
  selectedId: string | null;
}

/** Break a site id after each underscore so a long id wraps at the separators, not mid-word. */
function SiteId({ id }: { id: string }) {
  const parts = id.split('_');
  return (
    <span className="font-data">
      {parts.map((part, index) => (
        <Fragment key={index}>
          {index > 0 ? '_' : null}
          {index > 0 ? <wbr /> : null}
          {part}
        </Fragment>
      ))}
    </span>
  );
}

/** A dataset name that may wrap where a new word starts inside it ("CoralSound|Explorer"), so one long name does not set the column's width. */
function DatasetName({ name }: { name: string }) {
  return name.split(/(?<=[a-z])(?=[A-Z])/).map((part, index) => (
    <Fragment key={index}>
      {index > 0 ? <wbr /> : null}
      {part}
    </Fragment>
  ));
}

const EVIDENCE_LABELS = { acoustic_reference: 'Acoustic reference', location_only: 'Location only' } as const;

/** "Yes" or "No": whether the audio manifest holds a recording for the site. */
function recordingWord(site: ContractSite): 'Yes' | 'No' {
  return recordedSiteIds().has(site.site_id) ? 'Yes' : 'No';
}

const SORT_COLUMN_SET: ReadonlySet<string> = new Set(SORT_COLUMNS);

/** The URL sort as the table's descriptor. */
export function sortToDescriptor(sort: SortState): DataTableSort {
  return { column: sort.column, direction: sort.direction === 'asc' ? 'ascending' : 'descending' };
}

/** The table's descriptor as a URL sort, or null for a column the URL does not allow. */
export function descriptorToSort(descriptor: DataTableSort): SortState | null {
  if (!SORT_COLUMN_SET.has(descriptor.column)) return null;
  return { column: descriptor.column as SortColumn, direction: descriptor.direction === 'ascending' ? 'asc' : 'desc' };
}

export const TABLE_COLUMNS: readonly DataTableColumn<ContractSite>[] = [
  { id: 'site', label: 'Site', sortable: true, sortValue: (site) => site.site_id, render: (site) => <SiteId id={site.site_id} /> },
  {
    id: 'status',
    label: 'Status',
    sortable: true,
    // The ordinal order of the habitat statuses (degraded first, unknown last), not the alphabet.
    sortValue: (site) => HABITAT_STATUSES.indexOf(site.status),
    render: (site) => (
      <span className="inline-flex items-center gap-2">
        {site.reference_role === 'location_only' ? <LocationOnlyMark /> : <StatusMark status={site.status} size={16} />}
        <span>{STATUS_LABELS[site.status]}</span>
      </span>
    ),
  },
  { id: 'place', label: 'Place', sortable: true, sortValue: (site) => site.location_label, render: (site) => site.location_label },
  { id: 'dataset', label: 'Dataset', sortable: true, sortValue: (site) => site.dataset_name, render: (site) => <DatasetName name={site.dataset_name} /> },
  {
    id: 'evidence',
    label: 'Evidence',
    sortable: true,
    sortValue: (site) => EVIDENCE_LABELS[site.reference_role],
    render: (site) => EVIDENCE_LABELS[site.reference_role],
  },
  {
    id: 'recording',
    label: 'Recording',
    sortable: true,
    sortValue: (site) => (recordedSiteIds().has(site.site_id) ? 1 : 0),
    render: recordingWord,
  },
  { id: 'licence', label: 'Licence', sortable: true, sortValue: (site) => site.licence, render: (site) => site.licence },
];

const sortParsers = { sort: exploreParsers.sort };

export function TableView({ id, sites, total, selectedId }: TableViewProps) {
  const { selectSite, clearSelection, clearFilters, setSort } = useExploreActions();
  const [{ sort }] = useQueryStates(sortParsers);
  const rows = useMemo(
    () => [...sites].sort((a, b) => (a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0)),
    [sites],
  );
  const setHovered = useExploreStore((state) => state.setHovered);
  const hoveredId = useExploreStore((state) => state.hoveredId);

  // Give back the hover this view set when it goes away (the Map view owns the hover again).
  useEffect(() => () => setHovered(null), [setHovered]);

  const onPointerOver = (event: PointerEvent<HTMLElement>) => {
    if (event.pointerType === 'touch') return;
    const target = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-site-row]') : null;
    setHovered(target?.dataset.siteRow ?? null);
  };

  return (
    <section
      id={id}
      tabIndex={-1}
      aria-label="Site table"
      className="bg-ground focus-visible:focus-ring-inset min-h-0 flex-1 overflow-y-auto px-2.5 py-5"
      onPointerOver={onPointerOver}
      onPointerLeave={() => setHovered(null)}
    >
      <DataTable<ContractSite>
        title="Reference sites"
        density="compact"
        noun="sites"
        nounSingular="site"
        columns={TABLE_COLUMNS}
        rows={rows}
        total={total}
        getRowId={(site) => site.site_id}
        sort={sortToDescriptor(sort)}
        onSortChange={(next) => {
          const state = descriptorToSort(next);
          if (state !== null) setSort(state);
        }}
        selectionMode="single"
        selectedId={selectedId}
        // Space toggles: choosing an unselected row selects the site, toggling the selected one off clears it.
        onSelectionChange={(next) => (next === null ? clearSelection() : selectSite(next))}
        onRowAction={selectSite}
        rowAttributes={(site) => ({
          'data-site-row': site.site_id,
          ...(site.site_id === hoveredId ? { 'data-force-hover': '', 'data-site-hovered': '' } : {}),
        })}
        // DataTable shows its empty state only when asked: filters that match nothing leave zero rows.
        state={rows.length === 0 ? 'empty' : 'default'}
        emptyTitle="No sites match."
        emptyBody="Clear the filters to see all sites."
        errorTitle="Sites could not be loaded."
        errorBody="Check your connection, then try again."
        onClearFilters={clearFilters}
      />
    </section>
  );
}
