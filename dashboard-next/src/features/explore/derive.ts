import type { ContractSite } from '@/features/contract';
import { HABITAT_STATUSES } from '@/features/ui';
import { recordedSiteIds } from './recordings';
import type { FacetId, FilterState } from './url-state';

/**
 * The explore filter engine (06-04, ATLAS-05): pure functions of the contract sites, the filter state
 * and the set of recorded site ids. Nothing here reads the URL or the DOM, and no id, label or count is
 * typed: every value comes from the sites passed in.
 *
 * Tracer slice: the status facet. The other facets, the clusters and the helpers arrive in the next task.
 */

/** How many values are selected across the four facets (0 means every site is shown). */
export function activeFilterCount(filters: FilterState): number {
  return filters.status.length + filters.place.length + filters.dataset.length + filters.evidence.length;
}

/** Within a facet values combine with OR; Exclude inverts the facet's test. No values selected is no filter. */
function facetPasses(selected: readonly string[], exclude: boolean, value: string): boolean {
  if (selected.length === 0) return true;
  return selected.includes(value) !== exclude;
}

/** True when the site passes every facet of the filter state. */
export function passesFilters(
  site: ContractSite,
  filters: FilterState,
  // Unused until the Evidence facet needs it; kept in the signature so callers do not change.
  _recorded: ReadonlySet<string> = recordedSiteIds(),
): boolean {
  return facetPasses(filters.status, filters.statusExclude, site.status);
}

/** The sites that pass the filter state, in the order given. */
export function filterSites(
  sites: readonly ContractSite[],
  filters: FilterState,
  recorded: ReadonlySet<string> = recordedSiteIds(),
): ContractSite[] {
  return sites.filter((site) => passesFilters(site, filters, recorded));
}

/**
 * How many sites carry each value of a facet, among the sites that pass every OTHER facet. The card's
 * own selection is ignored, so choosing a value never zeroes its siblings. Every value of the facet is a
 * key of the result, zeros included, in the order of `HABITAT_STATUSES`.
 */
export function facetCounts(
  sites: readonly ContractSite[],
  filters: FilterState,
  facet: Extract<FacetId, 'status'>,
  recorded: ReadonlySet<string> = recordedSiteIds(),
): Map<string, number> {
  const others: FilterState = { ...filters, [facet]: [], statusExclude: false };
  const counts = new Map<string, number>(HABITAT_STATUSES.map((status) => [status, 0]));
  for (const site of filterSites(sites, others, recorded)) {
    counts.set(site.status, (counts.get(site.status) ?? 0) + 1);
  }
  return counts;
}
