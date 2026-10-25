import type { ContractSite, Coverage } from '@/features/contract';
import { CITATIONS, formatCitation } from '@/lib/citations';
import { pluralSites } from './workspace-copy';

/**
 * The Inspector's computed strings and the dataset source record (06-06, UI-SPEC "Inspector" and
 * "Copywriting Contract"). Every number is a parameter, so no count is ever typed in a component
 * (copy-claims.test.ts scans src/** for that). Later Inspector plans add their own helpers here.
 */

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

export interface OverviewCounts {
  /** Sites with an embedding (an acoustic position). */
  acoustic: number;
  /** Sites with a place only. */
  locationOnly: number;
  /** Sites with at least one recording in the audio manifest. */
  recorded: number;
  datasets: number;
  places: number;
}

/**
 * The three data lines under the Overview numeral:
 * "{a} acoustic references · {b} location only", "{c} with a recording", "{d} datasets · {e} places".
 */
export function overviewLines({ acoustic, locationOnly, recorded, datasets, places }: OverviewCounts): [string, string, string] {
  return [
    `${count(acoustic, 'acoustic reference', 'acoustic references')} · ${locationOnly} location only`,
    `${recorded} with a recording`,
    `${count(datasets, 'dataset', 'datasets')} · ${count(places, 'place', 'places')}`,
  ];
}

/** The coverage flags the Overview and the Site view report when false, in display order. */
const NOT_AVAILABLE_FLAGS = [
  { flag: 'has_diel', label: 'Day-and-night pattern' },
  { flag: 'has_effort', label: 'Recording effort calendar' },
  { flag: 'has_detections', label: 'Sound detections' },
  { flag: 'has_pre_post_event', label: 'Before-and-after event recordings' },
] as const satisfies readonly { flag: keyof Coverage; label: string }[];

export interface NotAvailableRow {
  flag: (typeof NOT_AVAILABLE_FLAGS)[number]['flag'];
  label: string;
  /** "{label}: not available in contract v{n}". */
  text: string;
}

/**
 * One row per coverage flag that is false ("Day-and-night pattern: not available in contract v2"), so
 * every absent kind of evidence is visible. A flag that is true has no row. The fourth flag
 * (`has_pre_post_event`) goes beyond the three the UI-SPEC names: an absent kind of evidence is shown (P11).
 */
export function notAvailableRows(
  coverage: Pick<Coverage, 'has_diel' | 'has_effort' | 'has_detections' | 'has_pre_post_event'>,
  version: number,
): NotAvailableRow[] {
  return NOT_AVAILABLE_FLAGS.filter(({ flag }) => !coverage[flag]).map(({ flag, label }) => ({
    flag,
    label,
    text: `${label}: not available in contract v${version}`,
  }));
}

/** What a missing value reads, always followed by its stored reason when the contract has one. */
export const NOT_RECORDED = 'Not recorded';

/** The Site view's note for a selected site that the current filters hide. */
export const HIDDEN_BY_FILTERS = 'This site is hidden by the current filters.';

function signed(value: number): string {
  const text = Math.abs(value).toFixed(3);
  // U+2212 (a true minus sign), and no sign at all for a value that rounds to zero.
  return value < 0 && Number(text) !== 0 ? `−${text}` : text;
}

/** "{lat}, {lon}" to 3 decimals (about 100 m), negatives with U+2212. */
export function coordinateLine(lat: number, lng: number): string {
  return `${signed(lat)}, ${signed(lng)}`;
}

/** The Site view's evidence line: an acoustic reference, or a location-only site and what it therefore lacks. */
export function evidenceLine(site: Pick<ContractSite, 'reference_role'>): string {
  return site.reference_role === 'acoustic_reference'
    ? 'Acoustic reference'
    : 'Location only: this site has no embedding, so it has no acoustic position and no nearest sites.';
}

/**
 * The Cluster view's two data lines: "{n} sites · {a} acoustic references · {b} location only" and
 * "Datasets: {names}" (distinct names sorted, joined with ", "; "none" for an empty set). They count
 * `filteredMembers` (the members that pass the filters, what the mini-table lists) when given, else all
 * of the cluster's sites; `clusterFooter` and `filtersHide` say how many the filters leave out.
 */
export function clusterLines(
  cluster: { sites: readonly ContractSite[] },
  filteredMembers?: readonly ContractSite[],
): [string, string] {
  const members = filteredMembers ?? cluster.sites;
  const acoustic = members.filter((site) => site.reference_role === 'acoustic_reference').length;
  const names = [...new Set(members.map((site) => site.dataset_name))].sort();
  return [
    `${pluralSites(members.length)} · ${count(acoustic, 'acoustic reference', 'acoustic references')} · ${members.length - acoustic} location only`,
    `Datasets: ${names.length === 0 ? 'none' : names.join(', ')}`,
  ];
}

/** The mini-table footer: "Showing {k} of {n} sites in this cluster". */
export function clusterFooter(k: number, n: number): string {
  return `Showing ${k} of ${pluralSites(n)} in this cluster`;
}

/** The note under the footer when filters hide some members: "Filters hide {h} sites.". */
export function filtersHide(h: number): string {
  return `Filters hide ${pluralSites(h)}.`;
}

/** "{n} sites in this contract" ("1 site in this contract"). */
export function datasetSitesLine(n: number): string {
  return `${pluralSites(n)} in this contract`;
}

/** Announced after "Filter to this dataset": "Filtered to {name}: {n} sites.". */
export function datasetFilteredAnnouncement(name: string, n: number): string {
  return `Filtered to ${name}: ${pluralSites(n)}.`;
}

export interface DatasetSource {
  id: string;
  /** The contract's `dataset_name`. */
  name: string;
  licence: string;
  licenceUrl: string | null;
  doi: string | null;
  /** Why there is no DOI, when the contract says. */
  doiNote: string | null;
  /** The dataset's home page, from the contract. */
  url: string | null;
  /** The APA citation with its trailing URL removed, when the dataset id is a citations key. */
  citation: string | null;
  /** Sites of the dataset in the sites passed in. */
  siteCount: number;
}

function byId(a: ContractSite, b: ContractSite): number {
  return a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0;
}

/**
 * Everything the Inspector shows about one dataset. The name comes from the contract's own sites; the
 * licence and DOI come from the canonical citation record when the dataset id is a citations key
 * (src/lib/citations), otherwise from the first site of the dataset. Returns undefined when no site
 * carries the id.
 */
export function datasetSource(sites: readonly ContractSite[], datasetId: string): DatasetSource | undefined {
  const members = sites.filter((site) => site.dataset_id === datasetId).sort(byId);
  const first = members[0];
  if (first === undefined) return undefined;
  const known = Object.hasOwn(CITATIONS, datasetId) ? CITATIONS[datasetId] : undefined;
  return {
    id: datasetId,
    name: first.dataset_name,
    licence: known?.licence ?? first.licence,
    licenceUrl: known ? known.licence_url : first.licence_url,
    doi: known ? known.doi : first.doi,
    doiNote: first.doi_note,
    url: first.dataset_url,
    citation: known ? formatCitation(datasetId, 'apa').replace(/\s*https?:\/\/\S+$/, '') : null,
    siteCount: members.length,
  };
}

/**
 * The Nearest sites section (06-10, UI-SPEC "Site view" item 4 and N-3). The list is rank only: no
 * similarity value, no percentage, no "match" wording, because close in the embedding is not close in
 * reef condition. `dim` comes from the manifest and `others` is the embedded site count minus one.
 */
export function nearestSubtitle(dim: number, others: number): string {
  return `By SurfPerch embedding, all ${count(dim, 'dimension', 'dimensions')}, cosine similarity. Rank among ${count(others, 'other reference site', 'other reference sites')}.`;
}

export const NEAREST_CAVEAT =
  'Close in the embedding does not mean the reefs are in similar condition; datasets, places and recording dates differ.';

/** A location-only site has no embedding row. */
export const NEAREST_NO_EMBEDDING = 'Nearest sites are not available: this site has no embedding.';

/** The embeddings could not be loaded or verified: no list at all, never a made-up one. */
export const NEAREST_UNAVAILABLE = 'Nearest sites are not available in this view.';
