import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ContractSite } from '@/features/contract';
import {
  RESTORATION_LADDER,
  activeFilterCount,
  deriveClusters,
  facetCounts,
  facetValues,
  filterSites,
  isHiddenByFilters,
  passesFilters,
} from '@/features/explore/derive';
import { clusterSlug, datasetIds, placeSlugs } from '@/features/explore/ids';
import { recordedSiteIds } from '@/features/explore/recordings';
import type { FacetId, FilterState } from '@/features/explore/url-state';
import { HABITAT_STATUSES, STATUS_LABELS } from '@/features/ui';

/**
 * The explore filter engine (06-04, ATLAS-05): faceted counts against a brute-force recount over the
 * real contract, Include and Exclude, the Evidence groups, value ordering and the clusters. Every
 * expectation is computed from contracts/bucket/v1/sites.json and the audio manifest; no site id and no
 * count is typed here.
 */

// tests/unit -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: ContractSite[] }).sites;
const RECORDED = recordedSiteIds();

const EMPTY: FilterState = {
  status: [],
  place: [],
  dataset: [],
  evidence: [],
  statusExclude: false,
  placeExclude: false,
  datasetExclude: false,
  evidenceExclude: false,
};

const FACETS: readonly FacetId[] = ['status', 'place', 'dataset', 'evidence'];
const EVIDENCE_POSITION = ['acoustic_reference', 'location_only'] as const;
const EVIDENCE_AUDIO = ['has_recording', 'no_recording'] as const;
const EVIDENCE_ALL = [...EVIDENCE_POSITION, ...EVIDENCE_AUDIO] as const;

// ---- an independent reference implementation (the brute force) -------------------

/** Every value of a facet that this site carries. */
function valuesOf(site: ContractSite, facet: FacetId): string[] {
  if (facet === 'status') return [site.status];
  if (facet === 'place') return [clusterSlug(site.region)];
  if (facet === 'dataset') return [site.dataset_id];
  return [site.reference_role, RECORDED.has(site.site_id) ? 'has_recording' : 'no_recording'];
}

/** The reference predicate: AND across facets, OR within one, Exclude inverts; `skip` ignores one facet. */
function referencePasses(site: ContractSite, state: FilterState, skip?: FacetId): boolean {
  const group = (selected: readonly string[], values: readonly string[], exclude: boolean) =>
    selected.length === 0 || values.some((value) => selected.includes(value)) !== exclude;
  if (skip !== 'status' && !group(state.status, [site.status], state.statusExclude)) return false;
  if (skip !== 'place' && !group(state.place, [clusterSlug(site.region)], state.placeExclude)) return false;
  if (skip !== 'dataset' && !group(state.dataset, [site.dataset_id], state.datasetExclude)) return false;
  if (skip !== 'evidence') {
    const values = valuesOf(site, 'evidence');
    const position = state.evidence.filter((value) => (EVIDENCE_POSITION as readonly string[]).includes(value));
    const audio = state.evidence.filter((value) => (EVIDENCE_AUDIO as readonly string[]).includes(value));
    if (!group(position, values, state.evidenceExclude)) return false;
    if (!group(audio, values, state.evidenceExclude)) return false;
  }
  return true;
}

/** The values a facet offers, from the contract (not from the engine under test). */
function allValues(facet: FacetId): string[] {
  if (facet === 'status') return [...HABITAT_STATUSES];
  if (facet === 'place') return placeSlugs(SITES);
  if (facet === 'dataset') return datasetIds(SITES);
  return [...EVIDENCE_ALL];
}

function bruteForce(state: FilterState, facet: FacetId): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const value of allValues(facet)) {
    counts[value] = SITES.filter((site) => referencePasses(site, state, facet) && valuesOf(site, facet).includes(value)).length;
  }
  return counts;
}

function asRecord(map: ReadonlyMap<string, number>): Record<string, number> {
  return Object.fromEntries(map);
}

/** mulberry32: a small seeded generator, so the random states are the same on every run. */
function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomState(random: () => number): FilterState {
  const pick = <T extends string>(values: readonly T[], p: number): T[] => values.filter(() => random() < p);
  return {
    status: pick(HABITAT_STATUSES, 0.35),
    place: pick(allValues('place'), 0.3),
    dataset: pick(allValues('dataset'), 0.35),
    evidence: pick(EVIDENCE_ALL, 0.3),
    statusExclude: random() < 0.3,
    placeExclude: random() < 0.3,
    datasetExclude: random() < 0.3,
    evidenceExclude: random() < 0.3,
  };
}

const byLabel = (a: { id: string; label: string }, b: { id: string; label: string }) =>
  a.label.localeCompare(b.label, 'en') || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);

// ---- tests ----------------------------------------------------------------------

describe('the fixture data', () => {
  it('has both evidence roles, a recorded and an unrecorded site, and several places and datasets', () => {
    expect(new Set(SITES.map((site) => site.reference_role)).size).toBe(2);
    expect(SITES.some((site) => RECORDED.has(site.site_id))).toBe(true);
    expect(SITES.some((site) => !RECORDED.has(site.site_id))).toBe(true);
    expect(placeSlugs(SITES).length).toBeGreaterThan(1);
    expect(datasetIds(SITES).length).toBeGreaterThan(1);
  });
});

describe('filterSites and passesFilters', () => {
  it('with no filter every site passes', () => {
    expect(filterSites(SITES, EMPTY, RECORDED)).toHaveLength(SITES.length);
  });

  it('Include keeps the matching sites and Exclude removes them', () => {
    for (const facet of ['status', 'place', 'dataset'] as const) {
      const value = allValues(facet).find((candidate) => SITES.some((site) => valuesOf(site, facet).includes(candidate)))!;
      const matching = SITES.filter((site) => valuesOf(site, facet).includes(value));
      const include = filterSites(SITES, { ...EMPTY, [facet]: [value] }, RECORDED);
      const exclude = filterSites(SITES, { ...EMPTY, [facet]: [value], [`${facet}Exclude`]: true }, RECORDED);
      expect(include.map((site) => site.site_id)).toEqual(matching.map((site) => site.site_id));
      expect(exclude.every((site) => !valuesOf(site, facet).includes(value))).toBe(true);
      expect(include.length + exclude.length).toBe(SITES.length);
    }
  });

  it('an Exclude with no value selected is a no-op', () => {
    const state: FilterState = { ...EMPTY, statusExclude: true, placeExclude: true, datasetExclude: true, evidenceExclude: true };
    expect(filterSites(SITES, state, RECORDED)).toHaveLength(SITES.length);
  });

  it('values of one facet combine with OR and facets combine with AND', () => {
    const statuses = [...new Set(SITES.map((site) => site.status))].slice(0, 2);
    const datasets = [...new Set(SITES.map((site) => site.dataset_id))];
    const state: FilterState = { ...EMPTY, status: statuses as FilterState['status'], dataset: [datasets[0]!] };
    const expected = SITES.filter((site) => statuses.includes(site.status) && site.dataset_id === datasets[0]);
    expect(filterSites(SITES, state, RECORDED).map((site) => site.site_id)).toEqual(expected.map((site) => site.site_id));
  });

  it('Evidence: the two groups combine with AND inside the card', () => {
    const both = filterSites(SITES, { ...EMPTY, evidence: ['acoustic_reference', 'has_recording'] }, RECORDED);
    const expected = SITES.filter((site) => site.reference_role === 'acoustic_reference' && RECORDED.has(site.site_id));
    expect(both.map((site) => site.site_id)).toEqual(expected.map((site) => site.site_id));
    expect(both.length).toBeGreaterThan(0);
  });

  it('Evidence: both roles selected keeps every site, both audio values keep every site', () => {
    expect(filterSites(SITES, { ...EMPTY, evidence: ['acoustic_reference', 'location_only'] }, RECORDED)).toHaveLength(SITES.length);
    expect(filterSites(SITES, { ...EMPTY, evidence: ['has_recording', 'no_recording'] }, RECORDED)).toHaveLength(SITES.length);
  });

  it('Evidence Exclude removes each selected value in either group', () => {
    const state: FilterState = { ...EMPTY, evidence: ['location_only', 'has_recording'], evidenceExclude: true };
    const kept = filterSites(SITES, state, RECORDED);
    expect(kept.every((site) => site.reference_role !== 'location_only' && !RECORDED.has(site.site_id))).toBe(true);
  });

  it('passesFilters agrees with the reference predicate on 200 seeded states', () => {
    const random = mulberry32(2026);
    for (let run = 0; run < 200; run += 1) {
      const state = randomState(random);
      for (const site of SITES) expect(passesFilters(site, state, RECORDED)).toBe(referencePasses(site, state));
    }
  });
});

describe('facetCounts', () => {
  it('equals a brute-force recount for every facet and 200 seeded random filter states', () => {
    const random = mulberry32(54);
    for (let run = 0; run < 200; run += 1) {
      const state = randomState(random);
      for (const facet of FACETS) {
        expect(asRecord(facetCounts(SITES, state, facet, RECORDED))).toEqual(bruteForce(state, facet));
      }
    }
  });

  it('with no filter the counts are the number of sites carrying each value', () => {
    for (const facet of FACETS) {
      const counts = facetCounts(SITES, EMPTY, facet, RECORDED);
      for (const value of allValues(facet)) {
        expect(counts.get(value)).toBe(SITES.filter((site) => valuesOf(site, facet).includes(value)).length);
      }
    }
  });

  it('has a key for every value of the facet, zeros included', () => {
    const state: FilterState = { ...EMPTY, dataset: [datasetIds(SITES)[0]!] };
    for (const facet of FACETS) expect([...facetCounts(SITES, state, facet, RECORDED).keys()].sort()).toEqual([...allValues(facet)].sort());
  });

  it("ignores the card's own selection, so choosing a value never zeroes its siblings", () => {
    for (const facet of ['status', 'place', 'dataset'] as const) {
      const values = allValues(facet);
      const unfiltered = asRecord(facetCounts(SITES, EMPTY, facet, RECORDED));
      for (const value of values) {
        expect(asRecord(facetCounts(SITES, { ...EMPTY, [facet]: [value] }, facet, RECORDED))).toEqual(unfiltered);
        expect(asRecord(facetCounts(SITES, { ...EMPTY, [facet]: [value], [`${facet}Exclude`]: true }, facet, RECORDED))).toEqual(unfiltered);
      }
    }
  });

  it('counts under every other facet', () => {
    const dataset = datasetIds(SITES)[0]!;
    const counts = asRecord(facetCounts(SITES, { ...EMPTY, dataset: [dataset] }, 'status', RECORDED));
    for (const status of HABITAT_STATUSES) {
      expect(counts[status]).toBe(SITES.filter((site) => site.dataset_id === dataset && site.status === status).length);
    }
  });

  it('a filter that matches nothing gives zero counts, never missing keys', () => {
    // Pick a dataset and a status that no site of that dataset has.
    const dataset = datasetIds(SITES).find((id) => HABITAT_STATUSES.some((status) => !SITES.some((s) => s.dataset_id === id && s.status === status)))!;
    const status = HABITAT_STATUSES.find((value) => !SITES.some((site) => site.dataset_id === dataset && site.status === value))!;
    const state: FilterState = { ...EMPTY, dataset: [dataset], status: [status] };
    expect(filterSites(SITES, state, RECORDED)).toHaveLength(0);
    for (const facet of FACETS) {
      const counts = facetCounts(SITES, state, facet, RECORDED);
      expect(counts.size).toBe(allValues(facet).length);
    }
  });
});

describe('facetValues', () => {
  it('status rows are the five statuses in ordinal order with their labels', () => {
    const values = facetValues(SITES, 'status');
    expect(values.map((value) => value.id)).toEqual([...HABITAT_STATUSES]);
    expect(values.map((value) => value.label)).toEqual(HABITAT_STATUSES.map((status) => STATUS_LABELS[status]));
  });

  it('place rows are region slugs with the location label, sorted by label then id', () => {
    const values = facetValues(SITES, 'place');
    const expected = placeSlugs(SITES)
      .map((slug) => ({ id: slug, label: SITES.find((site) => clusterSlug(site.region) === slug)!.location_label }))
      .sort(byLabel);
    expect(values).toEqual(expected);
  });

  it('dataset rows are dataset ids with the dataset name, sorted by label then id', () => {
    const values = facetValues(SITES, 'dataset');
    const expected = datasetIds(SITES)
      .map((id) => ({ id, label: SITES.find((site) => site.dataset_id === id)!.dataset_name }))
      .sort(byLabel);
    expect(values).toEqual(expected);
  });

  it('evidence rows are the acoustic reference, location only, has a recording, no recording', () => {
    const values = facetValues(SITES, 'evidence');
    expect(values.map((value) => value.id)).toEqual([...EVIDENCE_ALL]);
    expect(values.map((value) => value.label)).toEqual(['Acoustic reference', 'Location only', 'Has a recording', 'No recording']);
  });

  it('breaks a label tie by id', () => {
    const twin = (site: ContractSite, dataset_id: string): ContractSite => ({ ...site, dataset_id, dataset_name: 'Same name' });
    const sites = [twin(SITES[0]!, 'b-id'), twin(SITES[1]!, 'a-id')];
    expect(facetValues(sites, 'dataset').map((value) => value.id)).toEqual(['a-id', 'b-id']);
  });
});

describe('deriveClusters', () => {
  it('returns one cluster per region with its sites sorted by id, centroid and bounds', () => {
    const clusters = deriveClusters(SITES);
    const regions = [...new Set(SITES.map((site) => site.region))];
    expect(clusters).toHaveLength(regions.length);
    expect(clusters.map((cluster) => cluster.label)).toEqual([...clusters.map((cluster) => cluster.label)].sort((a, b) => a.localeCompare(b, 'en')));
    for (const cluster of clusters) {
      const members = SITES.filter((site) => site.region === cluster.region);
      expect(cluster.slug).toBe(clusterSlug(cluster.region));
      expect(cluster.label).toBe(members[0]!.location_label);
      expect(cluster.sites.map((site) => site.site_id)).toEqual(members.map((site) => site.site_id).sort());
      const lat = members.reduce((sum, site) => sum + site.latitude, 0) / members.length;
      const lng = members.reduce((sum, site) => sum + site.longitude, 0) / members.length;
      expect(cluster.centroid.lat).toBeCloseTo(lat, 9);
      expect(cluster.centroid.lng).toBeCloseTo(lng, 9);
      expect(cluster.bounds).toEqual([
        [Math.min(...members.map((site) => site.longitude)), Math.min(...members.map((site) => site.latitude))],
        [Math.max(...members.map((site) => site.longitude)), Math.max(...members.map((site) => site.latitude))],
      ]);
    }
  });

  it('an empty input returns []', () => {
    expect(deriveClusters([])).toEqual([]);
  });
});

describe('helpers', () => {
  it('activeFilterCount counts the selected values across the facets', () => {
    expect(activeFilterCount(EMPTY)).toBe(0);
    const state: FilterState = { ...EMPTY, status: ['healthy', 'degraded'], place: ['a'], dataset: [], evidence: ['has_recording'], placeExclude: true };
    expect(activeFilterCount(state)).toBe(4);
  });

  it('isHiddenByFilters is true only for a contract id absent from the filtered set', () => {
    const filtered = SITES.slice(0, 3);
    for (const site of SITES) expect(isHiddenByFilters(site.site_id, filtered, SITES)).toBe(!filtered.includes(site));
    expect(isHiddenByFilters('not-a-site', filtered, SITES)).toBe(false);
    expect(isHiddenByFilters(null, filtered, SITES)).toBe(false);
  });

  it('the restoration ladder is the four statuses that are not unknown, in order', () => {
    expect([...RESTORATION_LADDER]).toEqual(HABITAT_STATUSES.filter((status) => status !== 'unknown'));
  });
});
