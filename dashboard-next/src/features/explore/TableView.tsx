'use client';

import { Fragment, useEffect, useMemo, type PointerEvent } from 'react';
import type { ContractSite } from '@/features/contract';
import { DataTable, type DataTableColumn } from '@/features/instrument';
import { STATUS_LABELS, StatusMark } from '@/features/ui';
import { recordedSiteIds } from './recordings';
import { useExploreStore } from './store';
import { useExploreActions } from './url-state';

/**
 * TableView (06-11, UI-SPEC "Table view", ATLAS-06, D-02): the Phase 4 DataTable fed the same filtered
 * sites and the same selection as the Atlas. Seven columns in the order of `SORT_COLUMNS`; every cell is
 * React text from a contract field or the audio manifest (T-06-11-02), nothing is HTML.
 *
 * Choosing a row (a click or Enter) selects the site and navigates nowhere: the Inspector, the Bench and
 * the map ring follow through the URL's `site` key like any other selection surface.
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
        // eslint-disable-next-line react/no-array-index-key -- the parts of one id are positional
        <Fragment key={index}>
          {index > 0 ? '_' : null}
          {index > 0 ? <wbr /> : null}
          {part}
        </Fragment>
      ))}
    </span>
  );
}

/** The dashed mark of a location-only site (the MarkLayer encoding): ground fill, dashed ink stroke, no status colour. */
function LocationOnlyMark() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0" data-dashed-mark="">
      <circle cx={8} cy={8} r={6} className="fill-ground stroke-ink" strokeWidth={2} strokeDasharray="3 2" />
    </svg>
  );
}

const EVIDENCE_LABELS = { acoustic_reference: 'Acoustic reference', location_only: 'Location only' } as const;

/** "Yes" or "No": whether the audio manifest holds a recording for the site. */
function recordingWord(site: ContractSite): 'Yes' | 'No' {
  return recordedSiteIds().has(site.site_id) ? 'Yes' : 'No';
}

export const TABLE_COLUMNS: readonly DataTableColumn<ContractSite>[] = [
  { id: 'site', label: 'Site', render: (site) => <SiteId id={site.site_id} /> },
  {
    id: 'status',
    label: 'Status',
    render: (site) => (
      <span className="inline-flex items-center gap-2">
        {site.reference_role === 'location_only' ? <LocationOnlyMark /> : <StatusMark status={site.status} size={16} />}
        <span>{STATUS_LABELS[site.status]}</span>
      </span>
    ),
  },
  { id: 'place', label: 'Place', render: (site) => site.location_label },
  { id: 'dataset', label: 'Dataset', render: (site) => site.dataset_name },
  { id: 'evidence', label: 'Evidence', render: (site) => EVIDENCE_LABELS[site.reference_role] },
  { id: 'recording', label: 'Recording', render: recordingWord },
  { id: 'licence', label: 'Licence', render: (site) => site.licence },
];

export function TableView({ id, sites, total, selectedId }: TableViewProps) {
  const { selectSite } = useExploreActions();
  const rows = useMemo(
    () => [...sites].sort((a, b) => (a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0)),
    [sites],
  );
  const setHovered = useExploreStore((state) => state.setHovered);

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
      className="bg-ground focus-visible:focus-ring-inset min-h-0 flex-1 overflow-y-auto p-5"
      onPointerOver={onPointerOver}
      onPointerLeave={() => setHovered(null)}
    >
      <DataTable<ContractSite>
        title="Reference sites"
        noun="sites"
        nounSingular="site"
        columns={TABLE_COLUMNS}
        rows={rows}
        total={total}
        getRowId={(site) => site.site_id}
        selectionMode="single"
        selectedId={selectedId}
        onRowAction={selectSite}
        rowAttributes={(site) => ({ 'data-site-row': site.site_id })}
      />
    </section>
  );
}
