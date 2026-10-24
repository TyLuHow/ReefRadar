'use client';

import { ArrowLeft } from 'lucide-react';
import type { ContractSite } from '@/features/contract';
import { Button, Cell, Column, Row, STATUS_LABELS, StatusMark, Table, TableBody, TableHeader } from '@/features/ui';
import type { Cluster } from '../derive';
import { useExploreActions } from '../url-state';

/**
 * ClusterView (06-08, UI-SPEC "Inspector" Cluster view): a place cluster as an Inspector subject. A
 * "Back to overview" link (clears the selection), the eyebrow CLUSTER, the place name, and a compact
 * mini-table of the cluster's sites that pass the filters, sorted by site id. Pressing Enter on (or
 * clicking) a row selects that site: the Site view then offers "Back to {Place}", which selects this
 * cluster again. Hierarchy navigation, not history.
 */

export interface ClusterViewProps {
  /** The cluster with all its member sites in the contract (sorted by site id). */
  cluster: Cluster;
  /** The sites that pass the current filters (any subset of the contract; members are picked out). */
  filtered: readonly ContractSite[];
  /** The id of the heading, so the Inspector region can be labelled by it. */
  headingId?: string;
}

export function ClusterView({ cluster, filtered, headingId }: ClusterViewProps) {
  const { selectSite, clearSelection } = useExploreActions();
  const shown = new Set(filtered.map((site) => site.site_id));
  // cluster.sites is in code-point order of site_id, which is the order the mini-table keeps.
  const rows = cluster.sites.filter((site) => shown.has(site.site_id));

  return (
    <div className="flex flex-col gap-6" data-testid="cluster-view">
      <div>
        <Button variant="quiet" onPress={clearSelection} className="-ms-5">
          <ArrowLeft aria-hidden="true" size={18} />
          Back to overview
        </Button>
      </div>

      <div>
        <p className="type-eyebrow text-muted">CLUSTER</p>
        <h2 id={headingId} className="font-display text-lead break-words" data-testid="cluster-name">
          {cluster.label}
        </h2>
      </div>

      <Table aria-label={`Sites in ${cluster.label}`} onRowAction={(key) => selectSite(String(key))} data-testid="cluster-sites">
        <TableHeader>
          <Column isRowHeader>Site</Column>
          <Column>Status</Column>
        </TableHeader>
        <TableBody>
          {rows.map((site) => (
            <Row key={site.site_id} id={site.site_id} textValue={site.site_id} className="cursor-pointer">
              <Cell className="font-data">{site.site_id}</Cell>
              <Cell>
                <span className="inline-flex items-center gap-2">
                  <StatusMark status={site.status} size={16} />
                  <span>{STATUS_LABELS[site.status]}</span>
                </span>
              </Cell>
            </Row>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}
