'use client';

import clsx from 'clsx';
import { ArrowLeft } from 'lucide-react';
import { Fragment, type ReactNode } from 'react';
import type { ContractSite } from '@/features/contract';
import { ProvenanceChip, RLabel, doiUrl, safeHttpsUrl, whyPanelDataFromSite } from '@/features/instrument';
import { Button, STATUS_LABELS, StatusMark } from '@/features/ui';
import { clusterSlug } from '../ids';
import { useExploreActions } from '../url-state';

/**
 * SiteView (06-01, UI-SPEC "Inspector", Site view items 1, 2 and 5): the selected site's id, status
 * (shape plus word), its reference label with the definition and who assigned it, and the source block
 * with dataset, DOI and licence. The label is the dataset authors', never the model's: it sits in a
 * solid R-LABEL. A site with no label definition shows its status basis in the label's place.
 *
 * Every external link passes `safeHttpsUrl` or `doiUrl` (T-06-01-02): a value that is not an absolute
 * https URL is plain text. New-tab links carry `rel="noopener noreferrer"`. Each link stands on its own
 * line with a 44 px hit area. A missing value reads "Not recorded" with the stored reason, never dropped.
 *
 * Nearest sites, the evidence line, the not-available rows, the actions and the Back link arrive with
 * plans 06-06 and 06-07; the swap mechanism and this view's props stay stable.
 */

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
      <span>Not recorded</span>
      {reason ? <span className="mt-1 block text-small text-muted">{reason}</span> : null}
    </>
  );
}

export interface SiteViewProps {
  site: ContractSite;
  /** The id of the heading, so the Inspector region can be labelled by it. */
  headingId?: string;
}

export function SiteView({ site, headingId }: SiteViewProps) {
  const unknown = site.status === 'unknown';
  const { selectCluster } = useExploreActions();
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
      </div>

      <RLabel kind="reference">
        {unknown ? (
          <p className="text-body">{site.status_basis ?? 'Not recorded'}</p>
        ) : (
          <>
            <p className="text-body font-semibold">{site.label_original ?? 'Not recorded'}</p>
            {site.label_definition ? <p className="text-small text-muted">{`“${site.label_definition}”`}</p> : null}
          </>
        )}
        <p className="text-small text-muted">{`Assigned by ${site.label_assigned_by}`}</p>
        {site.label_note ? <p className="text-small text-muted">{site.label_note}</p> : null}
        {site.period ? <p className="text-small text-muted">{site.period}</p> : null}
        <div className="mt-2">
          <ProvenanceChip kind="label" panel={whyPanelDataFromSite(site, {})} />
        </div>
      </RLabel>

      <section aria-labelledby="site-source-heading">
        <h3 id="site-source-heading" className="type-eyebrow text-muted">
          SOURCE
        </h3>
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
        </dl>
      </section>
    </div>
  );
}
