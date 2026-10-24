'use client';

import clsx from 'clsx';
import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import type { ContractSite } from '@/features/contract';
import { doiUrl, safeHttpsUrl } from '@/features/instrument';
import { Button } from '@/features/ui';
import { filterSites } from '../derive';
import { datasetFilteredAnnouncement, datasetSitesLine, datasetSource, type DatasetSource } from '../inspector-copy';
import { recordedSiteIds } from '../recordings';
import { useExploreStore } from '../store';
import { useExploreActions, useFilters } from '../url-state';

/**
 * DatasetView (06-06, UI-SPEC "Inspector" Dataset view, A-24): a dataset as an Inspector subject. Back
 * link; eyebrow "DATASET"; the dataset name; its citation from src/lib/citations when the dataset id is
 * a citations key; the DOI and the licence as links on their own lines (44 px hit area, the full-size
 * form the spec asks for wherever a link is the primary affordance); "{n} sites in this contract",
 * counted from the contract; and "Filter to this dataset", which sets the Dataset facet to include only
 * this dataset and announces the result.
 *
 * Every href passes `safeHttpsUrl` or `doiUrl` (T-06-06-01): a value that is not an absolute https URL
 * is plain text. New-tab links carry `rel="noopener noreferrer"`. A missing DOI reads "Not recorded"
 * with the contract's reason, never dropped.
 */

const LINK = 'inline-flex min-h-11 items-center text-accent underline underline-offset-2 wrap-anywhere';

/** An external link on its own line with a 44 px hit area; non-https values are shown as text. */
export function SourceLink({ href, className, children }: { href: string | undefined; className?: string; children: ReactNode }) {
  if (href === undefined) return <span className={clsx('inline-flex min-h-11 items-center wrap-anywhere', className)}>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={clsx(LINK, className)}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/** The dataset's DOI as an own-line link, or "Not recorded" with the stored reason. */
export function DoiLine({ source }: { source: Pick<DatasetSource, 'doi' | 'doiNote'> }) {
  if (source.doi === null) {
    return (
      <p className="text-body">
        <span>Not recorded</span>
        {source.doiNote ? <span className="mt-1 block text-small text-muted">{source.doiNote}</span> : null}
      </p>
    );
  }
  const href = safeHttpsUrl(doiUrl(source.doi));
  return (
    <p>
      <SourceLink href={href} className="font-data">
        {doiUrl(source.doi)}
      </SourceLink>
    </p>
  );
}

export interface DatasetViewProps {
  /** Every contract site (the dataset, its count and the filtered count are all computed from these). */
  sites: readonly ContractSite[];
  datasetId: string;
  /** The id of the heading, so the Inspector region can be labelled by it. */
  headingId?: string;
  onBack: () => void;
}

export function DatasetView({ sites, datasetId, headingId, onBack }: DatasetViewProps) {
  const source = useMemo(() => datasetSource(sites, datasetId), [sites, datasetId]);
  const filters = useFilters();
  const { setFacet, setFacetMode } = useExploreActions();
  const announce = useExploreStore((state) => state.announce);
  const pending = useRef(false);

  // The count a visitor sees once the filter is on: this dataset's sites that pass the other facets.
  const shownAfter = useMemo(
    () => filterSites(sites, { ...filters, dataset: [datasetId], datasetExclude: false }, recordedSiteIds()).length,
    [sites, filters, datasetId],
  );
  const isOnlyThisDataset = filters.dataset.length === 1 && filters.dataset[0] === datasetId && !filters.datasetExclude;

  // The rail announces every filter change; this announcement is made after it, so it is the one heard.
  useEffect(() => {
    if (!pending.current || !isOnlyThisDataset || source === undefined) return;
    pending.current = false;
    announce(datasetFilteredAnnouncement(source.name, shownAfter));
  }, [isOnlyThisDataset, shownAfter, source, announce]);

  if (source === undefined) {
    // A dataset that is not in this contract (it cannot be reached from the Overview): go back.
    return (
      <div className="flex flex-col gap-4" data-testid="dataset-view">
        <BackLink onBack={onBack} />
        <h2 id={headingId} className="text-lead">
          Dataset not found
        </h2>
        <p className="text-body text-muted">This dataset is not in the current contract.</p>
      </div>
    );
  }

  const licenceHref = safeHttpsUrl(source.licenceUrl);
  // The dataset's home page is a separate line only when it is not the DOI's own address.
  const doiHref = source.doi === null ? undefined : safeHttpsUrl(doiUrl(source.doi));
  const candidateHref = safeHttpsUrl(source.url);
  const pageHref = candidateHref !== doiHref ? candidateHref : undefined;

  return (
    <div className="flex flex-col gap-6" data-testid="dataset-view">
      <BackLink onBack={onBack} />
      <div>
        <p className="type-eyebrow text-muted">DATASET</p>
        <h2 id={headingId} className="text-lead break-words" data-testid="dataset-name">
          {source.name}
        </h2>
        {source.citation !== null ? <p className="mt-2 text-small text-muted">{source.citation}</p> : null}
      </div>

      <dl className="flex flex-col gap-3">
        <div>
          <dt className="type-eyebrow text-muted">DOI</dt>
          <dd>
            <DoiLine source={source} />
          </dd>
        </div>
        <div>
          <dt className="type-eyebrow text-muted">Licence</dt>
          <dd className="text-body">
            <SourceLink href={licenceHref}>{source.licence}</SourceLink>
          </dd>
        </div>
        {pageHref !== undefined ? (
          <div>
            <dt className="type-eyebrow text-muted">Dataset page</dt>
            <dd className="text-body">
              <SourceLink href={pageHref}>{pageHref}</SourceLink>
            </dd>
          </div>
        ) : null}
      </dl>

      <p className="font-data text-body" data-testid="dataset-sites">
        {datasetSitesLine(source.siteCount)}
      </p>

      <div>
        <Button
          variant="secondary"
          onPress={() => {
            if (isOnlyThisDataset) {
              // Nothing will change in the address, so there is no filter change to wait for.
              announce(datasetFilteredAnnouncement(source.name, shownAfter));
              return;
            }
            pending.current = true;
            setFacet('dataset', [datasetId]);
            setFacetMode('dataset', false);
          }}
        >
          Filter to this dataset
        </Button>
      </div>
    </div>
  );
}

function BackLink({ onBack }: { onBack: () => void }) {
  return (
    <div>
      <Button variant="quiet" onPress={onBack} className="-ms-5">
        <ArrowLeft aria-hidden="true" size={18} />
        Back to overview
      </Button>
    </div>
  );
}
