import { echoValue } from '@/features/explore/ids';

/**
 * The /listen strings (07-23, UI-SPEC "Copy" and "Choose a recording"). Fixed sentences and small builders
 * only: nothing here types a count, a level, a distance or a date. A value that comes from the URL goes
 * through `echoValue` (40 characters) and is rendered by the caller as React text, never as HTML.
 */

export const LISTEN_EYEBROW = 'A real recording · nothing synthetic';
export const LISTEN_HEADLINE = 'Listen to real reef recordings.';

/** The featured player's empty state (no clip selected). */
export const NO_RECORDING = {
  title: 'No recording selected.',
  body: 'Choose a recording to listen.',
} as const;

/** The label of the recording list, used as its visible heading and its accessible name. */
export const CHOOSER_LABEL = 'Choose a recording';

/** The mark on a list option that is one of the same-minute ladder clips (it repeats a reference site id). */
export const LADDER_CLIP_MARK = 'Ladder clip';

/** The notice for a URL id that names no recording; the id is echoed truncated, as text. */
export function noRecordingWithId(id: string): string {
  return `No recording with the id “${echoValue(id)}”.`;
}

/** Announced (polite) when choosing another recording stops a clip that was playing. */
export function playbackStopped(id: string): string {
  return `Playback stopped. Clip changed to ${id}.`;
}

/** The muted line of a list option: "{Place} · {recorded date}". */
export function optionText(place: string, date: string): string {
  return `${place} · ${date}`;
}

/** The country a MARRS site id prefix stands for, used when the contract has not loaded a place label yet. */
const COUNTRY_BY_PREFIX: Readonly<Record<string, string>> = {
  aus: 'Australia',
  idn: 'Indonesia',
  ind: 'Indonesia',
  ken: 'Kenya',
  mdv: 'Maldives',
  mex: 'Mexico',
};

/** The country named by a site id's prefix ("ind_H1" is Indonesia), or the upper-case prefix when it is not one we know. */
export function countryFromSiteId(siteId: string): string {
  const prefix = siteId.split('_')[0] ?? siteId;
  return Object.hasOwn(COUNTRY_BY_PREFIX, prefix) ? COUNTRY_BY_PREFIX[prefix]! : prefix.toUpperCase();
}
