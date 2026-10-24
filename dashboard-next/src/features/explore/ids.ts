import type { ContractSite } from '@/features/contract';

/**
 * The ids the explore URL stores for places and datasets, and the one place a URL value is echoed back
 * to the visitor (06-03, UI-SPEC "URL state"). Pure functions of the contract sites: no id is typed.
 */

/** A place cluster is a contract `region`; the URL stores its slug (for example "south-sulawesi"). */
export function clusterSlug(region: string): string {
  return region
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function sortedDistinct(values: Iterable<string>): string[] {
  return [...new Set(values)].sort();
}

/** The distinct place slugs of the contract sites, in code-point order. */
export function placeSlugs(sites: readonly ContractSite[]): string[] {
  return sortedDistinct(sites.map((site) => clusterSlug(site.region)));
}

/** The distinct dataset ids of the contract sites, in code-point order. */
export function datasetIds(sites: readonly ContractSite[]): string[] {
  return sortedDistinct(sites.map((site) => site.dataset_id));
}

/** How much of a URL value may be echoed back to the visitor; mirrors `echoParam` of the contract version pin. */
const MAX_ECHO = 40;

/** A URL value shown in a notice: truncated to 40 characters plus "...", and rendered only as React text. */
export function echoValue(raw: string): string {
  return raw.length > MAX_ECHO ? `${raw.slice(0, MAX_ECHO)}...` : raw;
}
