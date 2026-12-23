import type { AudioExcerpt } from '@/lib/audio-manifest';
import { excerptCitationId } from '@/lib/audio-manifest';
import { getCitation, type CitationRecord } from '@/lib/citations';
import { excerptStatus } from './excerpt-identity';
import { doiUrl, safeHttpsUrl } from './safe-url';
import type { WhyPanelData } from './WhyPanel';

/**
 * The source line's facts (07-08, LISTEN-02): site, dataset, recording time, DOI and licence of a
 * committed excerpt, read from the manifest excerpt and `citations.json` only, so they exist without the
 * API or the contract. One pure function feeds the component, the plain-text form and the Why panel.
 *
 * The recording time is the recorder-clock string printed as it is ("2022-08-30 12:00"): the recorder's
 * timezone is unverified, so nothing converts it. A DOI or licence that is missing is said so in words
 * ("not recorded"), never dropped; a URL that is not a safe https URL is never linked (T-07-21).
 */

export const NOT_RECORDED = 'not recorded';

const present = (value: string | null | undefined): value is string => typeof value === 'string' && value.trim() !== '';

/** "2022-08-30T12:00:00" as "2022-08-30 12:00". The text is the recorder's own clock; it is never converted. */
export function formatRecorderTime(raw: string): string {
  if (!present(raw)) return NOT_RECORDED;
  const [date, time] = raw.trim().split('T');
  if (time === undefined || time.length < 5) return date;
  return `${date} ${time.slice(0, 5)}`;
}

/** What is known of the recorder clock's zone: stated when the file's own header gives it, otherwise unverified. */
export function recorderClockNote(timezone: string | undefined): string {
  return timezone !== undefined && /^UTC[+-]\d+ per file header$/.test(timezone) ? timezone : 'timezone unverified';
}

export interface SourceLineFacts {
  /** "timezone unverified", or "UTC+8 per file header". */
  clockNote?: string;
  siteId: string;
  /** The dataset's own name ("MARRS"), or its citation id when the record names none. */
  dataset: string;
  /** The citation's page, as a safe https URL when it has one. */
  datasetHref: string | undefined;
  /** "2022-08-30 12:00" (recorder clock). */
  recorded: string;
  /** The DOI, or "not recorded". */
  doi: string;
  /** `https://doi.org/{doi}` when the DOI exists and passes the link check. */
  doiHref: string | undefined;
  /** The licence, or "not recorded". */
  licence: string;
  /** The licence URL when it is a safe https URL. */
  licenceHref: string | undefined;
}

/** The facts from an explicit citation record (the seam the unit tests use for a record with no DOI). */
export function sourceLineFactsFrom(excerpt: AudioExcerpt, citation: CitationRecord): SourceLineFacts {
  const doi = present(citation.doi) ? citation.doi.trim() : undefined;
  const licence = present(citation.licence) ? citation.licence.trim() : undefined;
  return {
    siteId: excerpt.site_id,
    dataset: present(citation.short_name) ? citation.short_name : citation.id,
    datasetHref: safeHttpsUrl(citation.url),
    recorded: formatRecorderTime(excerpt.recorded_at_recorder_clock),
    clockNote: recorderClockNote(excerpt.timezone),
    doi: doi ?? NOT_RECORDED,
    doiHref: doi === undefined ? undefined : safeHttpsUrl(doiUrl(doi)),
    licence: licence ?? NOT_RECORDED,
    licenceHref: safeHttpsUrl(citation.licence_url),
  };
}

/** The five facts of an excerpt, in the fixed order: site, dataset, recorded time, DOI, licence. */
export function sourceLineFacts(excerpt: AudioExcerpt): SourceLineFacts {
  return sourceLineFactsFrom(excerpt, getCitation(excerptCitationId()));
}

/** The facts as the one sentence (for pages that cannot render links). */
export function sourceLineTextFrom(facts: SourceLineFacts): string {
  return [
    facts.siteId,
    facts.dataset,
    `recorded ${facts.recorded} on the recorder clock (${facts.clockNote ?? 'timezone unverified'})`,
    `DOI ${facts.doi}`,
    facts.licence,
  ].join(' · ');
}

export function sourceLineText(excerpt: AudioExcerpt): string {
  return sourceLineTextFrom(sourceLineFacts(excerpt));
}

/**
 * What the Why panel shows for a committed excerpt: the label's assigner and definition, the dataset,
 * its DOI and licence, and the recorder-clock time, all from the manifest and `citations.json`. A value
 * the excerpt does not have stays null, and the panel says "Not recorded".
 */
export function whyPanelDataFromExcerpt(excerpt: AudioExcerpt): WhyPanelData {
  const citation = getCitation(excerptCitationId());
  return {
    siteId: excerpt.site_id,
    status: excerptStatus(excerpt),
    assignedBy: excerpt.label?.label_assigned_by ?? null,
    definition: excerpt.label?.label_definition ?? null,
    datasetName: present(citation.short_name) ? citation.short_name : citation.id,
    datasetUrl: safeHttpsUrl(citation.url) ?? null,
    doi: present(citation.doi) ? citation.doi : null,
    licence: present(citation.licence) ? citation.licence : null,
    licenceUrl: safeHttpsUrl(citation.licence_url) ?? null,
    recordedAt: excerpt.recorded_at_recorder_clock,
  };
}
