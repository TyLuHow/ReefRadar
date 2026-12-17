'use client';

import { useMemo, type ReactNode } from 'react';
import { useCoverage, useReferenceSites, type ContractSite } from '@/features/contract';
import { Stat, StatusBand, safeHttpsUrl } from '@/features/instrument';
import { Button, EmptyState, ErrorState, LoadingState, Skeleton } from '@/features/ui';
import { filterSites, facetValues } from '../derive';
import { clusterSlug } from '../ids';
import { datasetSource, notAvailableRows, overviewLines } from '../inspector-copy';
import { recordedSiteIds } from '../recordings';
import { useExploreStore } from '../store';
import { useFilters } from '../url-state';
import { DoiLine, SourceLink } from './DatasetView';

/**
 * OverviewView (06-06, UI-SPEC "Inspector" Overview): what the Inspector shows with nothing selected, so
 * it is never blank. Everything is computed from the contract; nothing is typed:
 * 1. a Stat numeral of the filtered site count (label "sites") over three data lines: acoustic
 *    references and location-only sites, sites with a recording, datasets and places;
 * 2. a static StatusBand (no `onSelect`: filtering is done by the rail's 44 px rows) of the filtered sites;
 * 3. the Datasets list, one row per dataset in the full contract: the name (opens the Dataset view), the
 *    licence and the DOI on its own line. This list is the attribution for the data on screen;
 * 4. "Not in this contract version": one row per coverage flag that is false, from `useCoverage`, so
 *    absent evidence is visible. A flag that flips on removes its row;
 * 5. the prompt "Select a site or a cluster.".
 *
 * The inline notice (an unknown id dropped from the address, 06-03) is shown at the top. Loading is
 * skeleton blocks sized to the final layout with "Loading site details…"; a contract failure is an
 * ErrorState with Retry. Every href passes `safeHttpsUrl` or `doiUrl` (T-06-06-01).
 */

export interface OverviewViewProps {
  /** The id of the heading, so the Inspector region can be labelled by it. */
  headingId?: string;
  /** Opens the Dataset view for a dataset id. */
  onOpenDataset: (datasetId: string) => void;
}

function OverviewSkeleton() {
  return (
    <LoadingState label="Loading site details…" className="gap-6">
      <div className="flex items-baseline gap-4">
        <Skeleton className="h-16 w-28" />
        <Skeleton className="h-6 w-16" />
      </div>
      <div className="flex flex-col gap-2">
        <Skeleton className="h-6 w-56" />
        <Skeleton className="h-6 w-40" />
        <Skeleton className="h-6 w-48" />
      </div>
      <Skeleton className="h-16 w-full" />
      <div className="flex flex-col gap-3">
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
        <Skeleton className="h-11 w-full" />
      </div>
    </LoadingState>
  );
}

function computedCounts(filtered: readonly ContractSite[], recorded: ReadonlySet<string>) {
  return {
    acoustic: filtered.filter((site) => site.reference_role === 'acoustic_reference').length,
    locationOnly: filtered.filter((site) => site.reference_role === 'location_only').length,
    recorded: filtered.filter((site) => recorded.has(site.site_id)).length,
    datasets: new Set(filtered.map((site) => site.dataset_id)).size,
    places: new Set(filtered.map((site) => clusterSlug(site.region))).size,
  };
}

export function OverviewView({ headingId, onOpenDataset }: OverviewViewProps) {
  const sites = useReferenceSites();
  const coverage = useCoverage();
  const filters = useFilters();
  const notice = useExploreStore((state) => state.notice);
  const list = sites.data;

  const filtered = useMemo(() => (list === undefined ? undefined : filterSites(list, filters, recordedSiteIds())), [list, filters]);
  const lines = useMemo(
    () => (filtered === undefined ? undefined : overviewLines(computedCounts(filtered, recordedSiteIds()))),
    [filtered],
  );
  const datasets = useMemo(
    () =>
      list === undefined
        ? []
        : facetValues(list, 'dataset').flatMap((row) => {
            const source = datasetSource(list, row.id);
            return source === undefined ? [] : [source];
          }),
    [list],
  );

  const failure = sites.error ?? coverage.error;
  const version = sites.version ?? coverage.version;

  let body: ReactNode;
  if (failure !== null && (list === undefined || coverage.data === undefined)) {
    body = (
      <ErrorState
        announce="status"
        headingLevel={3}
        title="Site details could not be loaded."
        body="Check your connection, then try again."
        onRetry={() => void sites.refetch()}
      />
    );
  } else if (list === undefined || filtered === undefined || lines === undefined) {
    body = <OverviewSkeleton />;
  } else {
    const rows = coverage.data !== undefined && version !== undefined ? notAvailableRows(coverage.data, version) : undefined;
    body = (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col gap-2">
          <Stat value={filtered.length} label={filtered.length === 1 ? 'site' : 'sites'} />
          <div className="font-data text-body flex flex-col" data-testid="overview-lines">
            {lines.map((line) => (
              <p key={line}>{line}</p>
            ))}
          </div>
        </div>

        <section aria-labelledby="overview-status-heading">
          <h3 id="overview-status-heading" className="type-eyebrow text-muted mb-3">
            Habitat status
          </h3>
          <StatusBand items={filtered} statusOf={(site) => site.status} />
        </section>

        <section aria-labelledby="overview-datasets-heading">
          <h3 id="overview-datasets-heading" className="type-eyebrow text-muted">
            Datasets
          </h3>
          <ul className="mt-2 flex flex-col gap-4" data-testid="overview-datasets">
            {datasets.map((dataset) => {
              const licenceHref = safeHttpsUrl(dataset.licenceUrl);
              return (
                <li key={dataset.id} data-dataset={dataset.id} className="flex flex-col">
                  <div>
                    <Button variant="quiet" onPress={() => onOpenDataset(dataset.id)} className="-ms-5 justify-start!">
                      {dataset.name}
                    </Button>
                  </div>
                  <p className="text-small text-muted">
                    {licenceHref !== undefined ? <SourceLink href={licenceHref}>{dataset.licence}</SourceLink> : dataset.licence}
                  </p>
                  <DoiLine source={dataset} />
                </li>
              );
            })}
          </ul>
        </section>

        <section aria-labelledby="overview-absent-heading">
          <h3 id="overview-absent-heading" className="type-eyebrow text-muted">
            NOT IN THIS CONTRACT VERSION
          </h3>
          {rows === undefined ? (
            <Skeleton className="mt-2 h-6 w-full" />
          ) : (
            <ul className="mt-2 flex flex-col gap-1" data-testid="overview-absent">
              {rows.map((row) => (
                <li key={row.flag} className="text-body" data-flag={row.flag}>
                  {row.text}
                </li>
              ))}
            </ul>
          )}
        </section>

        <EmptyState
          variant="inline"
          title="Select a site or a cluster."
          body="Choose a mark on the map, a row in the table, or a place in the filters to see its label and sources."
        />
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4" data-testid="overview-view">
      <h2 id={headingId} className="sr-only">
        Inspector
      </h2>
      {notice !== null ? (
        <p data-testid="inspector-notice" className="text-body text-ink">
          {notice}
        </p>
      ) : null}
      {body}
    </div>
  );
}
