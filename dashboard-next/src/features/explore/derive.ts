import type { ContractSite } from '@/features/contract';
import { HABITAT_STATUSES, STATUS_LABELS, type HabitatStatus } from '@/features/ui';
import { clusterSlug } from './ids';
import { recordedSiteIds } from './recordings';
import type { EvidenceValue, FacetId, FilterState } from './url-state';

/**
 * The explore filter engine (06-04, ATLAS-05): pure functions of the contract sites, the filter state
 * and the set of recorded site ids. Nothing here reads the URL or the DOM, and no id, label or count is
 * typed: every value comes from the sites passed in (the four evidence values are fixed vocabulary).
 *
 * Model: AND across facets, OR within a facet's values. Include keeps the sites that match a selected
 * value; Exclude removes them; a facet with no value selected is no filter, in either mode. The Evidence
 * card has two groups (acoustic position, audio) that share the card's mode and combine with AND.
 * A value the engine does not know matches nothing it can be compared with (T-06-04-01).
 */

/** The four non-unknown statuses in ladder order; "Restoration ladder only" selects exactly these. */
export const RESTORATION_LADDER: readonly HabitatStatus[] = HABITAT_STATUSES.filter((status) => status !== 'unknown');

const POSITION_VALUES: readonly EvidenceValue[] = ['acoustic_reference', 'location_only'];
const AUDIO_VALUES: readonly EvidenceValue[] = ['has_recording', 'no_recording'];
/** The Evidence card's values in display order. */
const EVIDENCE_VALUES_ORDERED: readonly EvidenceValue[] = [...POSITION_VALUES, ...AUDIO_VALUES];
const EVIDENCE_LABELS: Record<EvidenceValue, string> = {
  acoustic_reference: 'Acoustic reference',
  location_only: 'Location only',
  has_recording: 'Has a recording',
  no_recording: 'No recording',
};

/** How many values are selected across the four facets (0 means every site is shown). */
export function activeFilterCount(filters: FilterState): number {
  return filters.status.length + filters.place.length + filters.dataset.length + filters.evidence.length;
}

/** Within a group values combine with OR; Exclude inverts the group's test. Nothing selected is no filter. */
function groupPasses(selected: readonly string[], exclude: boolean, carried: readonly string[]): boolean {
  if (selected.length === 0) return true;
  return carried.some((value) => selected.includes(value)) !== exclude;
}

/** The evidence values this site carries: its role and whether it has a recording. */
function evidenceOf(site: ContractSite, recorded: ReadonlySet<string>): EvidenceValue[] {
  return [site.reference_role, recorded.has(site.site_id) ? 'has_recording' : 'no_recording'];
}

/** The values of a facet that a site carries. */
function valuesOf(site: ContractSite, facet: FacetId, recorded: ReadonlySet<string>): string[] {
  if (facet === 'status') return [site.status];
  if (facet === 'place') return [clusterSlug(site.region)];
  if (facet === 'dataset') return [site.dataset_id];
  return evidenceOf(site, recorded);
}

/** True when the site passes the facet; the Evidence facet is the AND of its two groups. */
function passesFacet(site: ContractSite, filters: FilterState, facet: FacetId, recorded: ReadonlySet<string>): boolean {
  switch (facet) {
    case 'status':
      return groupPasses(filters.status, filters.statusExclude, [site.status]);
    case 'place':
      return groupPasses(filters.place, filters.placeExclude, [clusterSlug(site.region)]);
    case 'dataset':
      return groupPasses(filters.dataset, filters.datasetExclude, [site.dataset_id]);
    case 'evidence': {
      const carried = evidenceOf(site, recorded);
      const position = filters.evidence.filter((value) => POSITION_VALUES.includes(value));
      const audio = filters.evidence.filter((value) => AUDIO_VALUES.includes(value));
      return groupPasses(position, filters.evidenceExclude, carried) && groupPasses(audio, filters.evidenceExclude, carried);
    }
  }
}

const ALL_FACETS: readonly FacetId[] = ['status', 'place', 'dataset', 'evidence'];

/** True when the site passes every facet of the filter state. */
export function passesFilters(
  site: ContractSite,
  filters: FilterState,
  recorded: ReadonlySet<string> = recordedSiteIds(),
): boolean {
  return ALL_FACETS.every((facet) => passesFacet(site, filters, facet, recorded));
}

/** The sites that pass the filter state, in the order given. */
export function filterSites(
  sites: readonly ContractSite[],
  filters: FilterState,
  recorded: ReadonlySet<string> = recordedSiteIds(),
): ContractSite[] {
  return sites.filter((site) => passesFilters(site, filters, recorded));
}

export interface FacetValueRow {
  id: string;
  label: string;
}

function compareRows(a: FacetValueRow, b: FacetValueRow): number {
  return a.label.localeCompare(b.label, 'en') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
}

/** Code-point order, so the first site of a group is stable across locales. */
function byId(a: ContractSite, b: ContractSite): number {
  return a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0;
}

/**
 * The rows of a facet, read from the sites. Status: the five statuses in ordinal order. Place: one row
 * per region (slug and `location_label`) and Dataset: one row per dataset (id and `dataset_name`), both
 * sorted by label with `localeCompare('en')`, ties by id. Evidence: acoustic reference, location only,
 * has a recording, no recording.
 */
export function facetValues(sites: readonly ContractSite[], facet: FacetId): FacetValueRow[] {
  if (facet === 'status') return HABITAT_STATUSES.map((status) => ({ id: status, label: STATUS_LABELS[status] }));
  if (facet === 'evidence') return EVIDENCE_VALUES_ORDERED.map((value) => ({ id: value, label: EVIDENCE_LABELS[value] }));
  const rows = new Map<string, FacetValueRow>();
  for (const site of [...sites].sort(byId)) {
    const id = facet === 'place' ? clusterSlug(site.region) : site.dataset_id;
    if (!rows.has(id)) rows.set(id, { id, label: facet === 'place' ? site.location_label : site.dataset_name });
  }
  return [...rows.values()].sort(compareRows);
}

/**
 * How many sites carry each value of a facet, among the sites that pass every OTHER facet. The card's
 * own selection (and its mode) is ignored, so choosing a value never zeroes its siblings. Every value of
 * the facet is a key of the result, zeros included. Cost: O(facets x sites), recomputed per render pass.
 */
export function facetCounts(
  sites: readonly ContractSite[],
  filters: FilterState,
  facet: FacetId,
  recorded: ReadonlySet<string> = recordedSiteIds(),
): Map<string, number> {
  const counts = new Map<string, number>(facetValues(sites, facet).map((row) => [row.id, 0]));
  const others = ALL_FACETS.filter((candidate) => candidate !== facet);
  for (const site of sites) {
    if (!others.every((other) => passesFacet(site, filters, other, recorded))) continue;
    for (const value of valuesOf(site, facet, recorded)) {
      const current = counts.get(value);
      if (current !== undefined) counts.set(value, current + 1);
    }
  }
  return counts;
}

export interface Cluster {
  /** The URL id of the cluster (`clusterSlug(region)`). */
  slug: string;
  region: string;
  /** The place name shown to the visitor (`location_label`). */
  label: string;
  /** The member sites, sorted by site id. */
  sites: ContractSite[];
  /** The mean latitude and longitude of the members. */
  centroid: { lat: number; lng: number };
  /** `[[minLng, minLat], [maxLng, maxLat]]`, the shape MapLibre's fitBounds takes. */
  bounds: [[number, number], [number, number]];
}

/** One cluster per region among `sites`, ordered by label (ties by slug). An empty input returns []. */
export function deriveClusters(sites: readonly ContractSite[]): Cluster[] {
  const groups = new Map<string, ContractSite[]>();
  for (const site of [...sites].sort(byId)) {
    const slug = clusterSlug(site.region);
    const members = groups.get(slug);
    if (members === undefined) groups.set(slug, [site]);
    else members.push(site);
  }
  const clusters: Cluster[] = [];
  for (const [slug, members] of groups) {
    const first = members[0]!;
    const lats = members.map((site) => site.latitude);
    const lngs = members.map((site) => site.longitude);
    clusters.push({
      slug,
      region: first.region,
      label: first.location_label,
      sites: members,
      centroid: {
        lat: lats.reduce((sum, value) => sum + value, 0) / members.length,
        lng: lngs.reduce((sum, value) => sum + value, 0) / members.length,
      },
      bounds: [
        [Math.min(...lngs), Math.min(...lats)],
        [Math.max(...lngs), Math.max(...lats)],
      ],
    });
  }
  return clusters.sort((a, b) => a.label.localeCompare(b.label, 'en') || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0));
}

/**
 * True when `siteId` is a contract site that the filters hide: it is in `all` but absent from `filtered`.
 * A null id, or an id that is not a contract site, is never hidden (there is nothing to hide). Without
 * `all` any non-null id absent from `filtered` counts as hidden, so pass `all` when the id may be junk.
 */
export function isHiddenByFilters(
  siteId: string | null,
  filtered: readonly ContractSite[],
  all?: readonly ContractSite[],
): boolean {
  if (siteId === null) return false;
  if (all !== undefined && !all.some((site) => site.site_id === siteId)) return false;
  return !filtered.some((site) => site.site_id === siteId);
}
