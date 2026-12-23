import clsx from 'clsx';
import type { ReactNode } from 'react';
import type { AudioExcerpt } from '@/lib/audio-manifest';
import { ProvenanceChip } from './ProvenanceChip';
import { sourceLineFacts, whyPanelDataFromExcerpt } from './source-line';

/**
 * SourceLine (07-08, LISTEN-02): the one source line for every audio surface, directly under a well or a
 * clip. One wrapping paragraph, 16 px muted, built from the manifest excerpt and `citations.json` (so it
 * exists without the API):
 *
 *   {site_id} · {dataset} · recorded {YYYY-MM-DD HH:MM} on the recorder clock (timezone unverified) · DOI {doi} · {licence}
 *
 * The DOI links to https://doi.org/{doi} and the licence to its licence URL, as inline prose links (the
 * paragraph is marked `data-inline-links`, the target-size exemption for links inside a sentence). A
 * value without a safe https URL is plain text, never dropped and never linked. With `withChip` a source
 * ProvenanceChip follows; its Why panel carries own-line 44 px DOI and licence links. Without an excerpt
 * nothing renders, so a source line never has an empty field.
 */

export type SourceLineTone = 'ground' | 'band' | 'well';

export interface SourceLineProps {
  excerpt?: AudioExcerpt;
  tone?: SourceLineTone;
  withChip?: boolean;
  className?: string;
}

const TONE_TEXT: Record<SourceLineTone, string> = {
  ground: 'text-muted',
  band: 'text-on-band-muted',
  well: 'text-well-muted',
};

const LINK = 'underline underline-offset-2 focus-state:focus-ring';

function Fact({ href, children }: { href: string | undefined; children: ReactNode }) {
  if (href === undefined) return <>{children}</>;
  return (
    <a href={href} rel="noopener noreferrer" className={LINK}>
      {children}
    </a>
  );
}

export function SourceLine({ excerpt, tone = 'ground', withChip = false, className }: SourceLineProps) {
  if (!excerpt) return null;
  const facts = sourceLineFacts(excerpt);
  const panel = whyPanelDataFromExcerpt(excerpt);

  return (
    <div className={clsx('flex flex-col items-start gap-3', className)}>
      <p
        data-source-line=""
        data-inline-links=""
        data-site={facts.siteId}
        data-recorded={facts.recorded}
        data-doi={facts.doi}
        data-licence={facts.licence}
        className={clsx('text-body wrap-anywhere', TONE_TEXT[tone])}
      >
        <span className="font-data">{facts.siteId}</span>
        {' · '}
        {facts.dataset}
        {' · '}
        recorded {facts.recorded} on the recorder clock ({facts.clockNote ?? 'timezone unverified'})
        {' · '}
        DOI <Fact href={facts.doiHref}>{facts.doi}</Fact>
        {' · '}
        <Fact href={facts.licenceHref}>{facts.licence}</Fact>
      </p>
      {withChip ? <ProvenanceChip kind="source" panel={panel} /> : null}
    </div>
  );
}
