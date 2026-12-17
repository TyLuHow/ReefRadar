'use client';

import { ArrowLeft, Locate, Plus, X } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { useMemo } from 'react';
import type { ContractSite } from '@/features/contract';
import { Legend, ProvenanceChip } from '@/features/instrument';
import { Button, Cell, Column, Row, STATUS_LABELS, StatusMark, Table, TableBody, TableHeader, Tooltip } from '@/features/ui';
import {
  COMPARE_REASON_TEXT,
  compareAddReason,
  compareAddedAnnouncement,
  compareRemovedAnnouncement,
  compareSlot,
} from '../compare';
import type { Cluster } from '../derive';
import { CLUSTER_FIT_MAX_ZOOM, FIT_PADDING } from '../geometry';
import { clusterFooter, clusterLines, datasetSource, filtersHide } from '../inspector-copy';
import { LocationOnlyMark } from '../LocationOnlyMark';
import { recordedSiteIds } from '../recordings';
import { useExploreStore } from '../store';
import { exploreParsers, useExploreActions } from '../url-state';

/**
 * ClusterView (06-08, UI-SPEC "Inspector" Cluster view): a place cluster as an Inspector subject.
 * "Back to overview" (clears the selection); the eyebrow CLUSTER and the place name; "Fly to {Place}"
 * in the place lens of the Map view (nowhere else is there a map to move); two computed lines and the habitat-status legend of the sites that pass the
 * filters; a compact mini-table of those sites by site id (Enter or a click selects the site, whose
 * "Back to {Place}" returns here) with an add-to-compare button on every row; the footer that says how
 * many of the cluster's sites are shown and how many the filters hide; one provenance chip per dataset
 * present; and "Clear selection".
 *
 * Add to compare follows the compare set rules (compareAddReason): disabled with a reason for a site
 * without a committed recording and when the set holds three; "Remove ... from compare" for a member.
 * The reason is also in the cell as text for assistive technology, because a tooltip is not shown to
 * touch or to a disabled control's keyboard user. Adding announces "Added {id} to compare as {slot}.".
 */

export interface ClusterViewProps {
  /** The cluster with all its member sites in the contract (sorted by site id). */
  cluster: Cluster;
  /** The sites that pass the current filters (any subset of the contract; members are picked out). */
  filtered: readonly ContractSite[];
  /** The id of the heading, so the Inspector region can be labelled by it. */
  headingId?: string;
}

function CompareCell({ site, cmp }: { site: ContractSite; cmp: readonly string[] }) {
  const { toggleCompare } = useExploreActions();
  const announce = useExploreStore((state) => state.announce);
  const reason = compareAddReason(site.site_id, cmp, recordedSiteIds());
  const blocked = reason === 'no-recording' || reason === 'full' ? reason : null;
  const label = reason === 'present' ? `Remove ${site.site_id} from compare` : `Add ${site.site_id} to compare`;

  const onPress = () => {
    if (reason === 'present') {
      toggleCompare(site.site_id);
      announce(compareRemovedAnnouncement(site.site_id));
    } else if (reason === null) {
      toggleCompare(site.site_id);
      announce(compareAddedAnnouncement(site.site_id, compareSlot(cmp.length)));
    }
  };

  return (
    // A disabled control receives no pointer events, so the reason is also the wrapper's native title: a
    // sighted mouse user sees it, and the sr-only text below carries it to assistive technology.
    <span className="inline-flex" title={blocked !== null ? COMPARE_REASON_TEXT[blocked] : undefined}>
      <Tooltip content={blocked !== null ? COMPARE_REASON_TEXT[blocked] : label}>
        <Button variant="icon" aria-label={label} isDisabled={blocked !== null} onPress={onPress}>
          {reason === 'present' ? (
            <X size={20} strokeWidth={1.5} aria-hidden="true" />
          ) : (
            <Plus size={20} strokeWidth={1.5} aria-hidden="true" />
          )}
        </Button>
      </Tooltip>
      {blocked !== null ? <span className="sr-only">{COMPARE_REASON_TEXT[blocked]}</span> : null}
    </span>
  );
}

export function ClusterView({ cluster, filtered, headingId }: ClusterViewProps) {
  const { selectSite, clearSelection, clearFilters } = useExploreActions();
  const requestCamera = useExploreStore((state) => state.requestCamera);
  const [{ cmp, lens, view }] = useQueryStates({ cmp: exploreParsers.cmp, lens: exploreParsers.lens, view: exploreParsers.view });

  // cluster.sites is in code-point order of site_id, which is the order the mini-table keeps.
  const rows = useMemo(() => {
    const shown = new Set(filtered.map((site) => site.site_id));
    return cluster.sites.filter((site) => shown.has(site.site_id));
  }, [cluster.sites, filtered]);
  const hidden = cluster.sites.length - rows.length;
  const lines = clusterLines(cluster, rows);

  // One source chip per dataset present among the shown sites, in the order the datasets first appear.
  const datasets = useMemo(() => {
    const seen = new Set<string>();
    const out = [];
    for (const site of rows) {
      if (seen.has(site.dataset_id)) continue;
      seen.add(site.dataset_id);
      const source = datasetSource(cluster.sites, site.dataset_id);
      if (source !== undefined) out.push(source);
    }
    return out;
  }, [rows, cluster.sites]);

  return (
    <div className="flex flex-col gap-6" data-testid="cluster-view">
      <div>
        <Button variant="quiet" onPress={clearSelection} className="-ms-5">
          <ArrowLeft aria-hidden="true" size={18} />
          Back to overview
        </Button>
      </div>

      <div className="flex flex-col items-start gap-3">
        <div>
          <p className="type-eyebrow text-muted">CLUSTER</p>
          <h2 id={headingId} className="font-display text-lead break-words" data-testid="cluster-name">
            {cluster.label}
          </h2>
        </div>
        {view === 'map' && lens === 'place' ? (
          <Button
            variant="secondary"
            onPress={() =>
              requestCamera({ kind: 'fit-bounds', bounds: cluster.bounds, padding: FIT_PADDING, maxZoom: CLUSTER_FIT_MAX_ZOOM })
            }
          >
            <Locate size={18} strokeWidth={1.5} aria-hidden="true" />
            {`Fly to ${cluster.label}`}
          </Button>
        ) : null}
      </div>

      <div className="font-data text-body flex flex-col" data-testid="cluster-lines">
        {lines.map((line) => (
          <p key={line}>{line}</p>
        ))}
      </div>

      <Legend
        mode="static"
        items={rows}
        statusOf={(site) => site.status}
        evidenceOf={(site) => site.reference_role}
      />

      <div>
        <Table aria-label={`Sites in ${cluster.label}`} onRowAction={(key) => selectSite(String(key))}>
          <TableHeader>
            <Column isRowHeader>Site</Column>
            <Column>Status</Column>
            <Column>
              <span className="sr-only">Compare</span>
            </Column>
          </TableHeader>
          <TableBody renderEmptyState={() => <p className="px-4 py-3 text-body text-muted">No sites in this cluster match the filters.</p>}>
            {rows.map((site) => (
              <Row key={site.site_id} id={site.site_id} textValue={site.site_id} className="cursor-pointer">
                <Cell className="font-data">{site.site_id}</Cell>
                <Cell>
                  <span className="inline-flex items-center gap-2">
                    {/* ATLAS-04: every list tells a location-only site from an acoustic reference, by mark and by words. */}
                    {site.reference_role === 'location_only' ? <LocationOnlyMark /> : <StatusMark status={site.status} size={16} />}
                    <span>
                      {STATUS_LABELS[site.status]}
                      {site.reference_role === 'location_only' ? <span className="block text-small text-muted">Location only</span> : null}
                    </span>
                  </span>
                </Cell>
                <Cell className="w-11 px-0! py-0! text-end">
                  <CompareCell site={site} cmp={cmp} />
                </Cell>
              </Row>
            ))}
          </TableBody>
        </Table>
        <div className="mt-3 flex flex-col items-start gap-1" data-testid="cluster-footer">
          <p className="text-body">{clusterFooter(rows.length, cluster.sites.length)}</p>
          {hidden > 0 ? (
            <>
              <p className="text-body">{filtersHide(hidden)}</p>
              <Button variant="quiet" onPress={clearFilters} className="-ms-5">
                Clear filters
              </Button>
            </>
          ) : null}
        </div>
      </div>

      {datasets.length > 0 ? (
        <div className="flex flex-wrap gap-3" data-testid="cluster-sources">
          {datasets.map((source) => (
            <ProvenanceChip
              key={source.id}
              kind="source"
              panel={{
                datasetName: source.name,
                datasetUrl: source.url,
                doi: source.doi,
                doiNote: source.doiNote,
                licence: source.licence,
                licenceUrl: source.licenceUrl,
              }}
            />
          ))}
        </div>
      ) : null}

      <div>
        <Button variant="quiet" onPress={clearSelection} className="-ms-5">
          Clear selection
        </Button>
      </div>
    </div>
  );
}
