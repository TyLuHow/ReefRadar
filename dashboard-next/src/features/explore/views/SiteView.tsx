'use client';

import clsx from 'clsx';
import { ArrowLeft, Link2 } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { Fragment, createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useContract, type ContractSite } from '@/features/contract';
import { ProvenanceChip, RLabel, doiUrl, safeHttpsUrl, whyPanelDataFromSite } from '@/features/instrument';
import { RegionNotes } from '@/features/instrument/RegionNotes';
import { regionIdForSite } from '@/features/instrument/region-sources';
import { Button, STATUS_LABELS, StatusMark } from '@/features/ui';
import {
  COMPARE_REASON_TEXT,
  compareAddReason,
  compareAddedAnnouncement,
  compareRemovedAnnouncement,
  compareSlot,
} from '../compare';
import { filterSites, isHiddenByFilters } from '../derive';
import { clusterSlug } from '../ids';
import { HIDDEN_BY_FILTERS, NOT_RECORDED, coordinateLine, evidenceLine, notAvailableRows } from '../inspector-copy';
import { recordedSiteIds } from '../recordings';
import { useExploreStore } from '../store';
import { exploreParsers, useExploreActions, useFilters } from '../url-state';
import { DOCKED_INSPECTOR_QUERY, useMediaQuery } from '../use-media-query';
import { LINK_COPIED, LINK_COPY_FAILED } from '../workspace-copy';
import { BenchBody, type PlaybackReporter } from '../Bench';
import { CompareChips } from '../CompareChips';
import { NearestSites } from './NearestSites';

/**
 * SiteView (06-01, completed in 06-08; UI-SPEC "Inspector" Site view items 1 to 3 and 5 to 7): the
 * selected site's id, status (shape plus word), the filters note, its reference label with the
 * definition and who assigned it, the evidence line, the nearest sites (06-10), the source block, what this contract version does
 * not hold, the actions and, below 1024 px, the Bench section (06-13); this view's props stay stable.
 *
 * The label is the dataset authors', never the model's: it sits in a solid R-LABEL. A site with no label
 * definition shows its status basis in the label's place. Whatever the contract states is shown in full:
 * ids, definitions, status bases and period text wrap, nothing is cut with an ellipsis.
 *
 * Every external link passes `safeHttpsUrl` or `doiUrl` (T-06-08-01): a value that is not an absolute
 * https URL is plain text. New-tab links carry `rel="noopener noreferrer"`. Each link stands on its own
 * line with a 44 px hit area. A missing value reads "Not recorded" with the stored reason, never dropped.
 * All contract text is rendered as React text (T-06-08-02); there is no HTML injection path.
 */

/**
 * The Inspector sheet's playback reporter (06-13). The Site view is remounted for every site, so the stop-on-change
 * announcement is owned by the sheet, which outlives it; the Bench section below 1024 px reports through this context.
 * Absent on the docked layouts, where the Bench strip owns it.
 */
export const InspectorPlaybackContext = createContext<PlaybackReporter | undefined>(undefined);

/**
 * The Listening bench below 1024 px (06-13, UI-SPEC A-19): a bottom strip does not fit under a bottom sheet, so the
 * Bench is a section at the end of the Site view with the same body (the clip, a compact Transport and a 160 high
 * well, the caption and the attribution) and the compare chips. From 1024 px the strip under the Atlas carries it.
 */
function BenchSection({ site, sites }: { site: ContractSite; sites: readonly ContractSite[] }) {
  const playback = useContext(InspectorPlaybackContext);
  const headingId = useId();
  return (
    <section
      aria-labelledby={headingId}
      data-testid="site-bench"
      className="flex flex-col gap-3 [&_[data-spectrogram-state]]:h-[160px] [&_[data-well]]:h-[160px]"
    >
      <h3 id={headingId} className="type-eyebrow text-muted">
        LISTENING BENCH
      </h3>
      <CompareChips sites={sites} />
      <div className="-mx-4">
        <BenchBody site={site} playback={playback} />
      </div>
    </section>
  );
}

/** Text with a break opportunity after each underscore, so an id wraps where it reads naturally. */
function BreakAfterUnderscores({ text }: { text: string }) {
  const parts = text.split('_');
  return (
    <>
      {parts.map((part, index) => (
        <Fragment key={index}>
          {part}
          {index < parts.length - 1 ? (
            <>
              _<wbr />
            </>
          ) : null}
        </Fragment>
      ))}
    </>
  );
}

const LINK = 'inline-flex min-h-11 items-center text-accent underline underline-offset-2 wrap-anywhere';

function ExternalLink({ href, className, children }: { href: string | undefined; className?: string; children: ReactNode }) {
  if (href === undefined) return <span className={clsx('wrap-anywhere', className)}>{children}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={clsx(LINK, className)}>
      {children}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function NotRecorded({ reason }: { reason?: string | null }) {
  return (
    <>
      <span>{NOT_RECORDED}</span>
      {reason ? <span className="mt-1 block text-small text-muted">{reason}</span> : null}
    </>
  );
}

const COPIED_MS = 2000;

/** "Copy link to this site": the same clipboard behaviour and messages as the Atlas header's Copy link. */
function CopyLinkButton() {
  const announce = useExploreStore((state) => state.announce);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const copyLink = useCallback(async () => {
    try {
      // `navigator.clipboard` is absent outside a secure context; reading `.writeText` then throws, which lands below.
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      announce(LINK_COPY_FAILED);
      return;
    }
    announce(LINK_COPIED);
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }, [announce]);

  return (
    <Button variant="quiet" onPress={() => void copyLink()} className="-ms-5 justify-start!">
      <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />
      {copied ? 'Link copied' : 'Copy link to this site'}
    </Button>
  );
}

export interface SiteViewProps {
  site: ContractSite;
  /** The id of the heading, so the Inspector region can be labelled by it. */
  headingId?: string;
  /** Every contract site, to tell whether the filters hide this one. Without it the site is never reported hidden. */
  sites?: readonly ContractSite[];
}

export function SiteView({ site, headingId, sites }: SiteViewProps) {
  const unknown = site.status === 'unknown';
  const locationOnly = site.reference_role === 'location_only';
  const reasonId = useId();
  const { selectCluster, clearSelection, clearFilters, toggleCompare } = useExploreActions();
  const announce = useExploreStore((state) => state.announce);
  const [{ cmp }] = useQueryStates({ cmp: exploreParsers.cmp });
  const filters = useFilters();
  const contract = useContract();
  const belowDesk = !useMediaQuery(DOCKED_INSPECTOR_QUERY, true);

  const hidden = useMemo(() => {
    if (sites === undefined) return false;
    return isHiddenByFilters(site.site_id, filterSites(sites, filters, recordedSiteIds()), sites);
  }, [sites, filters, site.site_id]);

  const absent = useMemo(
    () => (contract.data === undefined || contract.version === undefined ? undefined : notAvailableRows(contract.data.coverage, contract.version)),
    [contract.data, contract.version],
  );

  const panel = whyPanelDataFromSite(site, { datasetVersion: contract.data?.dataset_version ?? null });
  const addReason = compareAddReason(site.site_id, cmp, recordedSiteIds());
  const blocked = addReason === 'no-recording' || addReason === 'full' ? addReason : null;

  const onToggleCompare = () => {
    if (addReason === 'present') {
      toggleCompare(site.site_id);
      announce(compareRemovedAnnouncement(site.site_id));
    } else if (addReason === null) {
      toggleCompare(site.site_id);
      announce(compareAddedAnnouncement(site.site_id, compareSlot(cmp.length)));
    }
  };

  return (
    <div className="flex flex-col gap-6" data-testid="site-view">
      <div>
        <Button variant="quiet" onPress={() => selectCluster(clusterSlug(site.region))} className="-ms-5">
          <ArrowLeft aria-hidden="true" size={18} />
          {`Back to ${site.location_label}`}
        </Button>
      </div>

      <div>
        <p className="type-eyebrow text-muted">SITE</p>
        <h2 id={headingId} className="font-data text-title break-words" data-testid="site-id">
          <BreakAfterUnderscores text={site.site_id} />
        </h2>
        <p className="mt-2 flex items-center gap-2 text-body font-semibold">
          <StatusMark status={site.status} size={20} />
          <span>{STATUS_LABELS[site.status]}</span>
        </p>
        {hidden ? (
          <div className="mt-3 flex flex-col items-start" data-testid="site-hidden">
            <p className="text-body">{HIDDEN_BY_FILTERS}</p>
            <Button variant="quiet" onPress={clearFilters} className="-ms-5">
              Clear filters
            </Button>
          </div>
        ) : null}
      </div>

      <RLabel kind="reference">
        {/* The dataset's own label shows whenever the contract has one. A dataset can label a site without saying anything
            about its health (CoralSoundExplorer's "tourist"): the status is then unknown, and the basis says why. */}
        {site.label_original !== null || !unknown ? (
          <>
            <p className="text-body font-semibold wrap-anywhere">{site.label_original ?? NOT_RECORDED}</p>
            {site.label_definition ? <p className="text-small text-muted wrap-anywhere">{`“${site.label_definition}”`}</p> : null}
          </>
        ) : null}
        {unknown ? <p className="text-body wrap-anywhere">{site.status_basis ?? NOT_RECORDED}</p> : null}
        <p className="text-small text-muted">{`Assigned by ${site.label_assigned_by}`}</p>
        {site.label_note ? <p className="text-small text-muted wrap-anywhere">{site.label_note}</p> : null}
        {site.period ? <p className="text-small text-muted wrap-anywhere">{site.period}</p> : null}
        <div className="mt-2">
          <ProvenanceChip kind="label" panel={panel} />
        </div>
      </RLabel>

      <p data-testid="site-evidence" className="flex items-start gap-2 text-body">
        {locationOnly ? (
          <span
            data-dashed-mark=""
            aria-hidden="true"
            className="mt-1.5 inline-block size-3 shrink-0 rounded-full border border-dashed border-ink"
          />
        ) : null}
        <span>{evidenceLine(site)}</span>
      </p>

      <NearestSites site={site} />

      <section aria-labelledby="site-source-heading" data-testid="site-source">
        <div className="flex flex-wrap items-center gap-3">
          <h3 id="site-source-heading" className="type-eyebrow text-muted">
            SOURCE
          </h3>
          <ProvenanceChip kind="source" panel={panel} />
        </div>
        <dl className="mt-2 flex flex-col gap-3">
          <div>
            <dt className="type-eyebrow text-muted">Dataset</dt>
            <dd className="text-body">
              <ExternalLink href={safeHttpsUrl(site.dataset_url)}>{site.dataset_name}</ExternalLink>
            </dd>
          </div>
          <div>
            <dt className="type-eyebrow text-muted">DOI</dt>
            <dd className="text-body">
              {site.doi ? (
                <ExternalLink href={safeHttpsUrl(doiUrl(site.doi))} className="font-data">
                  {doiUrl(site.doi)}
                </ExternalLink>
              ) : (
                <NotRecorded reason={site.doi_note} />
              )}
            </dd>
          </div>
          <div>
            <dt className="type-eyebrow text-muted">Licence</dt>
            <dd className="text-body">
              <ExternalLink href={safeHttpsUrl(site.licence_url)}>{site.licence}</ExternalLink>
            </dd>
          </div>
          <div>
            <dt className="type-eyebrow text-muted">Place</dt>
            <dd className="text-body wrap-anywhere">{site.location_label}</dd>
          </div>
          <div>
            <dt className="type-eyebrow text-muted">Coordinates</dt>
            <dd className="text-body">
              <span className="font-data">{coordinateLine(site.latitude, site.longitude)}</span>
              <span className="mt-1 block text-small text-muted">Location precision: site</span>
            </dd>
          </div>
        </dl>
      </section>

      <RegionNotes regionId={regionIdForSite(site.site_id)} />

      <section aria-labelledby="site-absent-heading">
        <h3 id="site-absent-heading" className="type-eyebrow text-muted">
          NOT IN THIS CONTRACT VERSION
        </h3>
        {absent === undefined ? null : (
          <ul className="mt-2 flex flex-col gap-1" data-testid="site-absent">
            {absent.map((row) => (
              <li key={row.flag} className="text-body" data-flag={row.flag}>
                {row.text}
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-col items-start gap-1" data-testid="site-actions">
        <Button
          variant="secondary"
          isDisabled={blocked !== null}
          onPress={onToggleCompare}
          aria-describedby={blocked !== null ? reasonId : undefined}
        >
          {addReason === 'present' ? 'Remove from compare' : 'Add to compare'}
        </Button>
        {blocked !== null ? (
          <p id={reasonId} className="text-small text-muted">
            {COMPARE_REASON_TEXT[blocked]}
          </p>
        ) : null}
        <CopyLinkButton />
        <Button variant="quiet" onPress={clearSelection} className="-ms-5 justify-start!">
          Clear selection
        </Button>
      </div>

      {belowDesk ? <BenchSection site={site} sites={sites ?? [site]} /> : null}
    </div>
  );
}
