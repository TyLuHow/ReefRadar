import type { ContractSite } from '@/features/contract';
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
