import { haversineKm } from './geo';
import { regionIdForSite, type RegionId } from './region-sources';

/**
 * Confounds (07-24, LISTEN-07, UI-SPEC "Confounds block", decision A-02): a pure diff of what differs
 * between the recordings of a comparison, so a difference in sound is never read as a finding about the
 * reef when place, date, time of day or dataset also differ. Every value in every sentence comes from
 * the inputs (the manifest excerpt's recorder-clock time, the contract site's country, label, coordinates
 * and dataset); nothing is typed here.
 *
 * Dimensions are listed in one fixed order: Place, Date, Time of day, Dataset. Values follow slot order.
 */

export type ConfoundSlot = 'A' | 'B' | 'C';

/** What one compared recording says about itself. */
export interface ClipFacts {
  slot: ConfoundSlot;
  /** The manifest excerpt id: rows are keyed by excerpt, never by site, so two excerpts of one site stay two rows. */
  excerptId: string;
  siteId: string;
  country: string;
  /** The contract's place label, or null before the contract has loaded. */
  placeLabel: string | null;
  lat: number | null;
  lon: number | null;
  /** Recorder-clock time as `YYYY-MM-DDTHH:MM:SS` (timezone unverified). */
  recordedAt: string;
  /** The contract's dataset name, or null before the contract has loaded. */
  datasetName: string | null;
}

const COUNTRY_BY_REGION: Record<RegionId, string> = {
  south_sulawesi: 'Indonesia',
  great_barrier_reef: 'Australia',
  mexican_caribbean: 'Mexico',
  florida_keys: 'USA',
  society_islands: 'French Polynesia',
  maldives: 'Maldives',
  kenya_coast: 'Kenya',
};

/** The country of a site from its id prefix, for use before the contract has loaded. */
export function countryForSite(siteId: string): string {
  return COUNTRY_BY_REGION[regionIdForSite(siteId)];
}

export interface ConfoundValue {
  slot: ConfoundSlot;
  value: string;
}

export interface ConfoundDimension {
  differs: boolean;
  /** False when a value is missing (the contract has not loaded), so "same" and "differs" would both be guesses. */
  known: boolean;
  /** One value per clip in slot order. */
  values: ConfoundValue[];
}

export interface ConfoundPlace extends ConfoundDimension {
  /** The one site id when every clip is from the same site (two excerpts of one site are not "different sites"), else null. */
  site: string | null;
  /** The largest distance between any two clips' sites, from haversineKm; null when any clip has no coordinates. */
  distanceKm: number | null;
}

export interface ConfoundsResult {
  place: ConfoundPlace;
  date: ConfoundDimension;
  time: ConfoundDimension;
  dataset: ConfoundDimension;
  /** The clips span more than one country. */
  multiCountry: boolean;
}

const dateOf = (recordedAt: string) => recordedAt.slice(0, 10);
const timeOf = (recordedAt: string) => recordedAt.slice(11, 16);

function dimension(facts: readonly ClipFacts[], pick: (fact: ClipFacts) => string | null, show: (fact: ClipFacts) => string = (fact) => pick(fact) ?? ''): ConfoundDimension {
  const keys = new Set(facts.map(pick));
  return { differs: keys.size > 1, known: !keys.has(null), values: facts.map((fact) => ({ slot: fact.slot, value: show(fact) })) };
}

function largestDistanceKm(facts: readonly ClipFacts[]): number | null {
  const points: { lat: number; lon: number }[] = [];
  for (const fact of facts) {
    if (fact.lat === null || fact.lon === null) return null;
    points.push({ lat: fact.lat, lon: fact.lon });
  }
  let largest = 0;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) largest = Math.max(largest, haversineKm(points[i]!, points[j]!));
  }
  return largest;
}

export function diffClips(facts: readonly ClipFacts[]): ConfoundsResult {
  const countries = new Set(facts.map((fact) => fact.country));
  // Place labels are compared only when every clip has one; otherwise all are compared by country, never half and half.
  const labelled = facts.every((fact) => fact.placeLabel !== null);
  const place = dimension(
    facts,
    (fact) => (labelled ? fact.placeLabel : fact.country),
    (fact) => (countries.size > 1 || !labelled ? fact.country : (fact.placeLabel ?? fact.country)),
  );
  const sites = new Set(facts.map((fact) => fact.siteId));
  return {
    place: { ...place, site: sites.size === 1 ? (facts[0]?.siteId ?? null) : null, distanceKm: largestDistanceKm(facts) },
    date: dimension(facts, (fact) => dateOf(fact.recordedAt)),
    time: dimension(facts, (fact) => timeOf(fact.recordedAt)),
    dataset: dimension(facts, (fact) => fact.datasetName),
    multiCountry: countries.size > 1,
  };
}

const GROUPED = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const GROUPED_ONE_DECIMAL = new Intl.NumberFormat('en-GB', { minimumFractionDigits: 1, maximumFractionDigits: 1 });

/**
 * The distance between sites as it is printed: under 2 km in metres rounded to 10 m ("1,060 m"), from 2 km
 * in kilometres with one decimal ("12.4 km"). Rounding to 10 m can reach 2,000 m (1.999 km); that is still
 * metres, because the unit is chosen from the unrounded distance.
 */
export function formatDistance(km: number): string {
  if (km < 2) return `${GROUPED.format(Math.round(km * 100) * 10)} m`;
  return `${GROUPED_ONE_DECIMAL.format(km)} km`;
}

export type ConfoundLineKey = 'place' | 'date' | 'time' | 'dataset' | 'timezone' | 'closing';

export interface ConfoundLine {
  key: ConfoundLineKey;
  text: string;
}

export const TIMEZONE_LINE = 'Recorder clocks may use different time zones, so the same clock time may not be the same time of day.';
export const CLOSING_LINE = "Sound can differ for any of these reasons, not only the reef's condition.";

const list = (values: readonly ConfoundValue[]) => values.map(({ slot, value }) => `${slot} ${value}`).join(', ');

function placeText(place: ConfoundPlace): string {
  if (place.differs) return `Place differs: ${list(place.values)}.`;
  if (place.site !== null) return `Same site: ${place.site}.`;
  const group = place.values[0]?.value ?? '';
  if (place.distanceKm === null) return `Same place group: ${group}. Distance not available.`;
  return `Same place group: ${group}. Different sites, up to ${formatDistance(place.distanceKm)} apart.`;
}

/** The sentences the block prints, in order. */
export function confoundLines(result: ConfoundsResult): ConfoundLine[] {
  const lines: ConfoundLine[] = [];
  const { place, date, time, dataset } = result;
  lines.push({ key: 'place', text: placeText(place) });
  lines.push({ key: 'date', text: date.differs ? `Date differs: ${list(date.values)}.` : `Same date: ${date.values[0]?.value ?? ''}.` });
  lines.push({
    key: 'time',
    text: time.differs ? `Time of day differs: ${list(time.values)} (recorder clock).` : `Same time of day: ${time.values[0]?.value ?? ''} on the recorder clock.`,
  });
  lines.push({
    key: 'dataset',
    text: !dataset.known ? 'Dataset not available.' : dataset.differs ? `Dataset differs: ${list(dataset.values)}.` : `Same dataset: ${dataset.values[0]?.value ?? ''}.`,
  });
  if (result.multiCountry) lines.push({ key: 'timezone', text: TIMEZONE_LINE });
  lines.push({ key: 'closing', text: CLOSING_LINE });
  return lines;
}
