'use client';

import { useId, type ReactNode } from 'react';
import { BAND_TABLE } from './band-table';
import { formatBandRange } from './BandToggle';
import {
  CANNOT_SHOW_LINE,
  REGION_ATTRIBUTION_LEAD,
  REGION_REFERENCES,
  REGION_SOURCES,
  type RegionBandNote,
  type RegionBasis,
  type RegionId,
  type RegionReference,
} from './region-sources';
import { doiUrl, safeHttpsUrl } from './safe-url';

/**
 * Region notes (LISTEN-04, 07-03): what published studies attribute sound to in the reefs of a region, per band
 * (Low, then High; each sub-heading names its frequencies, "Low, 50 to 800 Hz"), each note worded as attribution from the literature and followed by how the source was
 * established and the papers that say so. The section always ends with the line that the recording cannot show
 * which animal made a sound.
 *
 * Every link goes through `doiUrl` and `safeHttpsUrl` (T-07-08): a value that is not an absolute https URL is
 * shown as text. A reference has no title field, so no paper title can be rendered. Preprints, agency articles,
 * conference abstracts and theses carry a "not peer reviewed" label beside the citation.
 */

export interface RegionNotesProps {
  regionId: RegionId;
  /** The level of the section heading; the band sub-headings sit one level below it. Default 3. */
  headingLevel?: 3 | 4;
}

/** The basis in plain words (UI-SPEC "Region notes"). */
export const BASIS_TEXT: Readonly<Record<RegionBasis, string>> = {
  observed: 'Observed on video or with recorded animals.',
  inferred: 'Inferred by the authors from the sound.',
  general: 'General background cited by the authors.',
};

const KIND_LABEL: Readonly<Record<NonNullable<RegionReference['kind']>, string>> = {
  preprint: ', preprint, not peer reviewed',
  agency: ', agency article, not peer reviewed',
  conference: ', conference abstract, not peer reviewed',
  thesis: ', not peer reviewed',
};

/** "{authors} {year}, {venue}" plus the not-peer-reviewed label when the source carries one. Never a title. */
export function referenceLabel(reference: RegionReference): string {
  const label = `${reference.authors} ${reference.year}, ${reference.venue}`;
  if (reference.kind !== undefined) return `${label}${KIND_LABEL[reference.kind]}`;
  return reference.peerReviewed ? label : `${label}, not peer reviewed`;
}

/** The sentence a note prints: the lead, what the studies attribute the sound to, and the qualifying clause. */
export function noteSentence(note: RegionBandNote): string {
  return `${REGION_ATTRIBUTION_LEAD} ${note.attributedTo}${note.detail ? `, ${note.detail}` : ''}.`;
}

function referenceHref(reference: RegionReference): string | undefined {
  if (reference.doi) return safeHttpsUrl(doiUrl(reference.doi));
  return safeHttpsUrl(reference.url);
}

const LINK = 'text-accent underline underline-offset-2 wrap-anywhere';

function CitationLink({ reference }: { reference: RegionReference }) {
  const href = referenceHref(reference);
  const label = referenceLabel(reference);
  if (href === undefined) return <span className="wrap-anywhere">{label}</span>;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={LINK} data-reference-id={reference.id}>
      {label}
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function Cites({ ids }: { ids: readonly string[] }) {
  const items: ReactNode[] = [];
  ids.forEach((id, index) => {
    const reference = REGION_REFERENCES[id];
    if (reference === undefined) return;
    if (items.length > 0) items.push('; ');
    items.push(<CitationLink key={`${id}-${index}`} reference={reference} />);
  });
  if (items.length === 0) return null;
  return <>{items}</>;
}

type HeadingTag = 'h3' | 'h4' | 'h5';

export function RegionNotes({ regionId, headingLevel = 3 }: RegionNotesProps) {
  const headingId = useId();
  const region = REGION_SOURCES[regionId];
  if (region === undefined) return null;

  const Heading = `h${headingLevel}` as HeadingTag;
  const SubHeading = `h${headingLevel + 1}` as HeadingTag;

  return (
    <section aria-labelledby={headingId} data-testid="region-notes" data-region-id={regionId} className="flex flex-col gap-3">
      <Heading id={headingId} className="type-eyebrow text-muted">
        Sound sources reported for reefs in this region
      </Heading>
      <p className="text-body wrap-anywhere" data-testid="region-places">
        {`Places studied: ${region.studiedPlaces}.`}
      </p>
      {region.siteNote ? (
        <p className="text-body wrap-anywhere" data-testid="region-site-note">
          {region.siteNote}
        </p>
      ) : null}
      {BAND_TABLE.map((band) => {
        const notes = region.notes.filter((note) => note.band === band.id);
        if (notes.length === 0) return null;
        return (
          <div key={band.id} className="flex flex-col gap-2" data-band={band.id}>
            <SubHeading className="text-body font-semibold">{`${band.label}, ${formatBandRange(band.lowHz, band.highHz)}`}</SubHeading>
            <ul className="flex flex-col gap-3">
              {notes.map((note, index) => (
                <li key={`${band.id}-${index}`} className="flex flex-col gap-1" data-testid="region-note">
                  <p className="text-body wrap-anywhere">{noteSentence(note)}</p>
                  <p className="text-small text-muted wrap-anywhere" data-inline-links="">
                    {`${BASIS_TEXT[note.basis]} Sources: `}
                    <Cites ids={note.cites} />
                    {'.'}
                  </p>
                </li>
              ))}
            </ul>
          </div>
        );
      })}
      <p className="text-body font-semibold" data-testid="region-cannot-show">
        {CANNOT_SHOW_LINE}
      </p>
    </section>
  );
}
