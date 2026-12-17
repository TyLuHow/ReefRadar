// @vitest-environment jsdom
import { act as rtlAct, renderHook } from '@testing-library/react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createLoader, createSerializer } from 'nuqs';
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing';
import { describe, expect, it } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { HABITAT_STATUSES } from '@/features/ui';
import { compareAddReason, compareSlot, COMPARE_REASON_TEXT } from '@/features/explore/compare';
import { clusterSlug, datasetIds, echoValue, placeSlugs } from '@/features/explore/ids';
import { excerptForSite, recordedSiteIds } from '@/features/explore/recordings';
import {
  MAX_COMPARE,
  SORT_COLUMNS,
  exploreParsers,
  filterStateOf,
  roundCamera,
  sanitizeExploreState,
  useCamera,
  useExploreActions,
  useExploreState,
  useSelection,
} from '@/features/explore/url-state';

/**
 * The /explore URL state (06-03, PERSIST-01): every key's parser, push versus replace, selection
 * exclusivity, validation against the real contract sites and the real audio manifest, and the
 * one-replace cleanup. Site ids and counts are read from contracts/bucket/v1/sites.json and the audio
 * manifest, never typed here.
 */

// tests/unit -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: ContractSite[] }).sites;
const RECORDED = recordedSiteIds();
const RECORDED_ID = SITES.find((site) => RECORDED.has(site.site_id))!.site_id;
const RECORDED_IDS = SITES.filter((site) => RECORDED.has(site.site_id)).map((site) => site.site_id);
const UNRECORDED_ID = SITES.find((site) => !RECORDED.has(site.site_id))!.site_id;
const PLACES = placeSlugs(SITES);
const DATASETS = datasetIds(SITES);
const VERSION = 7;

/** act, then wait out nuqs's throttle queue (it flushes on a timer, even with the testing adapter's zero rate limit). */
async function act(callback: () => void | Promise<void>) {
  await rtlAct(async () => {
    await callback();
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

const parse = createLoader(exploreParsers);
const serialize = createSerializer(exploreParsers);

function stateOf(query: string) {
  return parse(query);
}

function context(extra: { raw?: string } = {}) {
  return {
    sites: SITES,
    recorded: RECORDED,
    version: VERSION,
    raw: extra.raw === undefined ? null : new URLSearchParams(extra.raw),
  };
}

function adapter(searchParams = '', updates: UrlUpdateEvent[] = []) {
  return withNuqsTestingAdapter({ searchParams, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });
}

describe('parsers', () => {
  it('omits every default from the serialised query', () => {
    expect(
      serialize({
        view: 'map',
        lens: 'place',
        status: [],
        place: [],
        dataset: [],
        evidence: [],
        status_x: false,
        place_x: false,
        dataset_x: false,
        evidence_x: false,
        sort: { column: 'site', direction: 'asc' },
        cmp: [],
        bench: null,
        site: null,
        cluster: null,
        lat: null,
        lng: null,
        z: null,
      }),
    ).toBe('');
  });

  it('round-trips every key through its parser and serializer', () => {
    const state = {
      view: 'table' as const,
      lens: 'sound' as const,
      site: RECORDED_ID,
      cluster: null,
      status: ['degraded', 'healthy'] as const,
      place: [PLACES[0]!],
      dataset: [DATASETS[0]!],
      evidence: ['has_recording' as const],
      status_x: true,
      place_x: false,
      dataset_x: true,
      evidence_x: false,
      sort: { column: 'status' as const, direction: 'desc' as const },
      cmp: RECORDED_IDS.slice(0, 2),
      bench: false,
      lat: 1.5,
      lng: -2.25,
      z: 7.75,
    };
    const query = serialize({ ...state, status: [...state.status] });
    const params = new URLSearchParams(query);
    expect(params.get('view')).toBe('table');
    expect(params.get('status_x')).toBe('1');
    expect(params.get('sort')).toBe('status:desc');
    expect(params.get('bench')).toBe('0');
    expect(params.has('place_x')).toBe(false);
    expect(parse(query)).toEqual({ ...state, status: [...state.status] });
  });

  it('reads an empty list value such as status= as an empty list', () => {
    expect(stateOf('?status=').status).toEqual([]);
    expect(stateOf('?cmp=').cmp).toEqual([]);
  });

  it('reads an unknown literal as the default or null and a sort that names no column as the default', () => {
    const state = stateOf('?view=sideways&lens=x&bench=7&sort=nope:asc&status_x=yes');
    expect(state.view).toBe('map');
    expect(state.lens).toBe('place');
    expect(state.bench).toBeNull();
    expect(state.sort).toEqual({ column: 'site', direction: 'asc' });
    expect(state.status_x).toBe(false);
  });

  it('knows the table columns of the spec as sort columns', () => {
    expect([...SORT_COLUMNS]).toEqual(['site', 'status', 'place', 'dataset', 'evidence', 'recording', 'licence']);
  });

  it('has exactly the keys of the UI-SPEC table: nothing else can carry free text into the URL', () => {
    expect(Object.keys(exploreParsers).sort()).toEqual(
      [
        'view', 'lens', 'site', 'cluster', 'status', 'place', 'dataset', 'evidence',
        'status_x', 'place_x', 'dataset_x', 'evidence_x', 'sort', 'cmp', 'bench', 'lat', 'lng', 'z',
      ].sort(),
    );
  });

  it('refuses free text in the compare set: only a site with a recording is ever written to cmp', async () => {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useExploreActions(), { wrapper: adapter('', updates) });
    await act(async () => {
      result.current.toggleCompare('<script>alert(1)</script>');
    });
    expect(updates).toHaveLength(0);
  });

  it('never touches cv when the explore keys are written over a base query', () => {
    expect(new URLSearchParams(serialize('?cv=2', { site: RECORDED_ID })).get('cv')).toBe('2');
    expect(Object.keys(exploreParsers)).not.toContain('cv');
  });

  it('puts the filter keys of the state in one FilterState', () => {
    const filters = filterStateOf(stateOf('?status=healthy&place_x=1&dataset=marrs&evidence=no_recording'));
    expect(filters).toEqual({
      status: ['healthy'],
      place: [],
      dataset: ['marrs'],
      evidence: ['no_recording'],
      statusExclude: false,
      placeExclude: true,
      datasetExclude: false,
      evidenceExclude: false,
    });
  });
});

describe('history: push versus replace', () => {
  it('selectSite pushes and sets site and nulls cluster in the same update', async () => {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useExploreActions(), { wrapper: adapter(`?cluster=${PLACES[0]}&lat=1&lng=2&z=3`, updates) });
    await act(async () => {
      result.current.selectSite(RECORDED_ID);
    });
    expect(updates).toHaveLength(1);
    expect(updates[0]!.options.history).toBe('push');
    expect(updates[0]!.searchParams.get('site')).toBe(RECORDED_ID);
    expect(updates[0]!.searchParams.has('cluster')).toBe(false);
    // The camera keys ride along untouched.
    expect(updates[0]!.searchParams.get('lat')).toBe('1');
  });

  it('selectCluster pushes and clears the site', async () => {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useExploreActions(), { wrapper: adapter(`?site=${RECORDED_ID}`, updates) });
    await act(async () => {
      result.current.selectCluster(PLACES[0]!);
    });
    expect(updates).toHaveLength(1);
    expect(updates[0]!.options.history).toBe('push');
    expect(updates[0]!.searchParams.get('cluster')).toBe(PLACES[0]);
    expect(updates[0]!.searchParams.has('site')).toBe(false);
  });

  it('clearSelection pushes and clears both selection keys', async () => {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useExploreActions(), { wrapper: adapter(`?site=${RECORDED_ID}`, updates) });
    await act(async () => {
      result.current.clearSelection();
    });
    expect(updates[0]!.options.history).toBe('push');
    expect(updates[0]!.searchParams.has('site')).toBe(false);
    expect(updates[0]!.searchParams.has('cluster')).toBe(false);
  });

  it('setView, setLens and toggleCompare push', async () => {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useExploreActions(), { wrapper: adapter('', updates) });
    await act(async () => {
      result.current.setView('table');
    });
    await act(async () => {
      result.current.setLens('sound');
    });
    await act(async () => {
      result.current.toggleCompare(RECORDED_ID);
    });
    expect(updates.map((update) => update.options.history)).toEqual(['push', 'push', 'push']);
    expect(updates[2]!.searchParams.get('cmp')).toBe(RECORDED_ID);
  });

  it('setFacet, setFacetMode, clearFilters, setSort and setBench replace', async () => {
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => useExploreActions(), { wrapper: adapter('', updates) });
    await act(async () => {
      result.current.setFacet('status', ['healthy']);
    });
    await act(async () => {
      result.current.setFacetMode('status', true);
    });
    await act(async () => {
      result.current.setSort({ column: 'place', direction: 'desc' });
    });
    await act(async () => {
      result.current.setBench(true);
    });
    await act(async () => {
      result.current.clearFilters();
    });
    expect(updates).toHaveLength(5);
    expect(updates.map((update) => update.options.history)).toEqual(['replace', 'replace', 'replace', 'replace', 'replace']);
    expect(updates[0]!.searchParams.get('status')).toBe('healthy');
    expect(updates[1]!.searchParams.get('status_x')).toBe('1');
    expect(updates[2]!.searchParams.get('sort')).toBe('place:desc');
    expect(updates[3]!.searchParams.get('bench')).toBe('1');
    // clearFilters removes the facet keys and the exclude flags, and leaves sort and bench alone.
    expect(updates[4]!.searchParams.has('status')).toBe(false);
    expect(updates[4]!.searchParams.has('status_x')).toBe(false);
    expect(updates[4]!.searchParams.get('sort')).toBe('place:desc');
  });

  it('writeCamera replaces, rounds, and writes only the three camera keys', async () => {
    const before = window.location.pathname;
    window.history.replaceState(null, '', '/explore/');
    try {
      const updates: UrlUpdateEvent[] = [];
      const { result } = renderHook(() => useCamera(), { wrapper: adapter(`?site=${RECORDED_ID}`, updates) });
      await act(async () => {
        result.current.writeCamera({ lat: 12.34567, lng: -0.0004, z: 7.004 });
      });
      expect(updates).toHaveLength(1);
      expect(updates[0]!.options.history).toBe('replace');
      expect(updates[0]!.searchParams.get('lat')).toBe('12.346');
      expect(updates[0]!.searchParams.get('lng')).toBe('0');
      expect(updates[0]!.searchParams.get('z')).toBe('7');
      expect(updates[0]!.searchParams.get('site')).toBe(RECORDED_ID);
    } finally {
      window.history.replaceState(null, '', before);
    }
  });

  it('writeCamera writes nothing once the browser has left the Explore route', async () => {
    const before = window.location.pathname;
    window.history.replaceState(null, '', '/about/');
    try {
      const updates: UrlUpdateEvent[] = [];
      const { result } = renderHook(() => useCamera(), { wrapper: adapter('', updates) });
      await act(async () => {
        result.current.writeCamera({ lat: 4.152, lng: -2.765, z: 0.63 });
      });
      expect(updates).toHaveLength(0);
    } finally {
      window.history.replaceState(null, '', before);
    }
  });

  it('toggleCompare removes a present id, refuses a fourth and refuses an id without a recording', async () => {
    const updates: UrlUpdateEvent[] = [];
    const full = RECORDED_IDS.slice(0, MAX_COMPARE);
    const { result } = renderHook(() => ({ actions: useExploreActions(), state: useExploreState()[0] }), {
      wrapper: adapter(`?cmp=${full.join(',')}`, updates),
    });
    expect(result.current.state.cmp).toEqual(full);
    await act(async () => {
      result.current.actions.toggleCompare(UNRECORDED_ID);
    });
    const extra = RECORDED_IDS[MAX_COMPARE];
    expect(extra).toBeDefined();
    await act(async () => {
      result.current.actions.toggleCompare(extra!);
    });
    // Neither refused toggle changed the compare set.
    expect(result.current.state.cmp).toEqual(full);
    await act(async () => {
      result.current.actions.toggleCompare(full[0]!);
    });
    expect(result.current.state.cmp).toEqual(full.slice(1));
    expect(updates[updates.length - 1]!.searchParams.get('cmp')).toBe(full.slice(1).join(','));
  });
});

describe('selection', () => {
  it('useSelection reads the site and the cluster', () => {
    const { result } = renderHook(() => useSelection(), { wrapper: adapter(`?site=${RECORDED_ID}`) });
    expect(result.current.siteId).toBe(RECORDED_ID);
    expect(result.current.clusterId).toBeNull();
  });

  it('a key set and read back across a flush returns the set value (A5)', async () => {
    const { result } = renderHook(() => useExploreState(), { wrapper: adapter() });
    await act(async () => {
      await result.current[1]({ site: 'first' });
      await result.current[1]({ site: RECORDED_ID });
    });
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 120));
    });
    expect(result.current[0].site).toBe(RECORDED_ID);
  });
});

describe('roundCamera', () => {
  it('maps -0 to 0 and never serialises -0', () => {
    const rounded = roundCamera({ lat: -0.0004, lng: -0.0004, z: 3 });
    expect(Object.is(rounded.lat, 0)).toBe(true);
    expect(Object.is(rounded.lng, 0)).toBe(true);
    expect(String(rounded.lat)).toBe('0');
  });

  it('rounds half away from zero at 3 and 2 decimals', () => {
    expect(roundCamera({ lat: 1.0005, lng: 1.0005, z: 1.005 })).toEqual({ lat: 1.001, lng: 1.001, z: 1.01 });
    expect(roundCamera({ lat: -1.0005, lng: -1.0005, z: 1 })).toEqual({ lat: -1.001, lng: -1.001, z: 1 });
  });

  it('clamps lat to [-90, 90], lng to [-180, 180] and z to [0, 19]', () => {
    expect(roundCamera({ lat: 95, lng: -200, z: 25 })).toEqual({ lat: 90, lng: -180, z: 19 });
    expect(roundCamera({ lat: -95, lng: 200, z: -3 })).toEqual({ lat: -90, lng: 180, z: 0 });
  });
});

describe('sanitizeExploreState', () => {
  it('returns an empty patch for an already-clean state (no replace is issued)', () => {
    const query = `?site=${RECORDED_ID}&status=degraded,healthy&place=${PLACES[0]}&sort=status:desc&lat=1.5&lng=2.5&z=3&cv=2`;
    const result = sanitizeExploreState(stateOf(query), context({ raw: query }));
    expect(result).toEqual({ patch: null, notices: [] });
  });

  it('returns an empty patch for a bare URL', () => {
    expect(sanitizeExploreState(stateOf(''), context({ raw: '' }))).toEqual({ patch: null, notices: [] });
  });

  it('drops an unknown site and names its id, truncated to 40 characters', () => {
    const long = 'x'.repeat(60);
    const result = sanitizeExploreState(stateOf(`?site=${long}`), context());
    expect(result.patch).toEqual({ site: null });
    expect(result.notices).toEqual([`No site with the id “${'x'.repeat(40)}...” in contract v${VERSION}.`]);
    const short = sanitizeExploreState(stateOf('?site=nope'), context());
    expect(short.notices).toEqual([`No site with the id “nope” in contract v${VERSION}.`]);
  });

  it('drops an unknown cluster', () => {
    const result = sanitizeExploreState(stateOf('?cluster=atlantis'), context());
    expect(result.patch).toEqual({ cluster: null });
    expect(result.notices).toHaveLength(1);
  });

  it('keeps the site and drops the cluster when a pasted URL carries both', () => {
    const result = sanitizeExploreState(stateOf(`?site=${RECORDED_ID}&cluster=${PLACES[0]}`), context());
    expect(result.patch).toEqual({ cluster: null });
    expect(result.notices).toEqual([]);
  });

  it('removes an unknown status value, removes duplicates and applies the canonical order', () => {
    const state = { ...stateOf(''), status: ['healthy', 'bogus', 'degraded', 'healthy', 'unknown', 'restored_mid', 'restored_early'] as never };
    const result = sanitizeExploreState(state, context());
    expect(result.patch?.status).toEqual([...HABITAT_STATUSES]);
  });

  it('sorts place, dataset and evidence, drops unknown values and duplicates', () => {
    const state = {
      ...stateOf(''),
      place: [PLACES[1]!, 'atlantis', PLACES[0]!, PLACES[1]!],
      dataset: [DATASETS[DATASETS.length - 1]!, DATASETS[0]!, 'nope'],
      evidence: ['no_recording', 'has_recording', 'bogus', 'no_recording'] as never,
    };
    const result = sanitizeExploreState(state, context());
    expect(result.patch?.place).toEqual([PLACES[0]!, PLACES[1]!].sort());
    expect(result.patch?.dataset).toEqual([DATASETS[0]!, DATASETS[DATASETS.length - 1]!].sort());
    expect(result.patch?.evidence).toEqual(['has_recording', 'no_recording']);
  });

  it('drops a cmp id without a recording with a notice, removes duplicates and caps at the maximum in insertion order', () => {
    const ids = RECORDED_IDS.slice(0, MAX_COMPARE + 1);
    const state = { ...stateOf(''), cmp: [ids[1]!, UNRECORDED_ID, ids[1]!, ...ids.filter((id) => id !== ids[1])] };
    const result = sanitizeExploreState(state, context());
    expect(result.patch?.cmp).toEqual([ids[1]!, ...ids.filter((id) => id !== ids[1])].slice(0, MAX_COMPARE));
    expect(result.notices).toEqual([`Removed ${UNRECORDED_ID} from compare: no recording.`]);
  });

  it('gives one notice however many cmp ids a link carries without a recording', () => {
    const bad = Array.from({ length: 50 }, (_, index) => `nope-${index}`);
    const result = sanitizeExploreState({ ...stateOf(''), cmp: [...bad, RECORDED_IDS[0]!] }, context());
    expect(result.patch?.cmp).toEqual([RECORDED_IDS[0]!]);
    expect(result.notices).toEqual(['Removed nope-0 and 49 more from compare: no recording.']);
  });

  it('keeps cmp in insertion order (the order assigns the slots A, B and C)', () => {
    const ids = RECORDED_IDS.slice(0, 2).reverse();
    const result = sanitizeExploreState({ ...stateOf(''), cmp: ids }, context());
    expect(result.patch).toBeNull();
  });

  it('replaces a sort that names no column with the default', () => {
    const state = { ...stateOf(''), sort: { column: 'nope', direction: 'asc' } as never };
    expect(sanitizeExploreState(state, context()).patch?.sort).toEqual({ column: 'site', direction: 'asc' });
  });

  it('clamps an out-of-range camera and rounds an unrounded one', () => {
    const clamped = sanitizeExploreState(stateOf('?lat=95&lng=10&z=25'), context());
    expect(clamped.patch).toEqual({ lat: 90, z: 19 });
    const rounded = sanitizeExploreState(stateOf('?lat=1.23456&lng=2&z=3'), context());
    expect(rounded.patch).toEqual({ lat: 1.235 });
  });

  it('ignores a camera with any of the three missing, and drops the stray keys', () => {
    const result = sanitizeExploreState(stateOf('?lat=10&z=4'), context());
    expect(result.patch).toEqual({ lat: null, z: null });
  });

  it('cleans raw junk the parsers dropped (unknown literal, empty list, junk sort) with one patch', () => {
    const raw = '?view=sideways&status=healthy,bogus&sort=nope:asc&cmp=&bench=7&cv=3';
    const result = sanitizeExploreState(stateOf(raw), context({ raw }));
    expect(result.patch).not.toBeNull();
    expect(Object.keys(result.patch ?? {}).sort()).toEqual(['bench', 'cmp', 'sort', 'status', 'view']);
    expect(result.patch).not.toHaveProperty('cv');
    expect(result.patch?.status).toEqual(['healthy']);
  });

  it('applies the patch in one replace through the actions and leaves cv alone', async () => {
    const raw = `?site=nope&view=sideways&cv=3`;
    const updates: UrlUpdateEvent[] = [];
    const { result } = renderHook(() => ({ actions: useExploreActions(), state: useExploreState()[0] }), { wrapper: adapter(raw, updates) });
    const outcome = sanitizeExploreState(result.current.state, context({ raw }));
    expect(outcome.patch).not.toBeNull();
    await act(async () => {
      result.current.actions.applyPatch(outcome.patch!);
    });
    expect(updates).toHaveLength(1);
    expect(updates[0]!.options.history).toBe('replace');
    expect(updates[0]!.searchParams.has('site')).toBe(false);
    expect(updates[0]!.searchParams.has('view')).toBe(false);
    expect(updates[0]!.searchParams.get('cv')).toBe('3');
  });
});

describe('helpers', () => {
  it('clusterSlug lower-cases, joins runs of non-alphanumerics with one hyphen and trims', () => {
    expect(clusterSlug('South Sulawesi')).toBe('south-sulawesi');
    expect(clusterSlug('  Florida   Keys!! ')).toBe('florida-keys');
    expect(clusterSlug('Mombasa / Coast')).toBe('mombasa-coast');
  });

  it('placeSlugs and datasetIds are the distinct, sorted values of the contract', () => {
    expect(PLACES).toEqual([...new Set(SITES.map((site) => clusterSlug(site.region)))].sort());
    expect(DATASETS).toEqual([...new Set(SITES.map((site) => site.dataset_id))].sort());
  });

  it('echoValue truncates to 40 characters plus an ellipsis', () => {
    expect(echoValue('a'.repeat(40))).toBe('a'.repeat(40));
    expect(echoValue('a'.repeat(41))).toBe(`${'a'.repeat(40)}...`);
  });

  it('recordedSiteIds and excerptForSite come from the audio manifest', () => {
    expect(RECORDED.size).toBeGreaterThan(0);
    const excerpt = excerptForSite(RECORDED_ID);
    expect(excerpt?.site_id).toBe(RECORDED_ID);
    expect(excerptForSite(UNRECORDED_ID)).toBeUndefined();
  });

  it('compareSlot letters the slots and compareAddReason names why an id cannot join', () => {
    expect([compareSlot(0), compareSlot(1), compareSlot(2)]).toEqual(['A', 'B', 'C']);
    expect(compareAddReason(UNRECORDED_ID, [], RECORDED)).toBe('no-recording');
    expect(compareAddReason(RECORDED_ID, [RECORDED_ID], RECORDED)).toBe('present');
    const full = RECORDED_IDS.slice(0, MAX_COMPARE);
    expect(compareAddReason(RECORDED_IDS[MAX_COMPARE] ?? 'extra', full, new Set([...RECORDED, RECORDED_IDS[MAX_COMPARE] ?? 'extra']))).toBe('full');
    expect(compareAddReason(RECORDED_ID, [], RECORDED)).toBeNull();
    expect(COMPARE_REASON_TEXT['no-recording']).toBe('No recording for this site.');
    expect(COMPARE_REASON_TEXT.full).toBe(`Compare holds up to ${MAX_COMPARE} recordings.`);
  });
});
