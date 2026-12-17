'use client';

import {
  createParser,
  createSerializer,
  parseAsArrayOf,
  parseAsFloat,
  parseAsString,
  parseAsStringLiteral,
  useQueryStates,
  type inferParserType,
} from 'nuqs';
import { useCallback, useMemo } from 'react';
import type { ContractSite } from '@/features/contract';
import { HABITAT_STATUSES } from '@/features/ui';
import { MAX_COMPARE, compareAddReason } from './compare';
import { datasetIds, echoValue, placeSlugs } from './ids';
import { recordedSiteIds } from './recordings';

/**
 * The /explore URL state (PERSIST-01, 06-01 and 06-03). Persisted view state lives in the URL and
 * nowhere else; nuqs owns the parsing, this module owns the vocabulary and the validation. The key
 * table is UI-SPEC "URL state". Nothing but contract ids, fixed enum values and rounded camera numbers
 * is ever written (T-06-03-01): no free text, no user input.
 *
 * History (Back must undo what a person did, and a pan must not flood it):
 * - push: `site`, `cluster`, `view`, `lens`, `cmp`;
 * - replace: filters, their exclude flags, `sort`, `bench`, and the camera.
 * nuqs promotes a whole throttled batch to a push as soon as one key in it asks for one (RESEARCH
 * Pattern 1), so a selection write never shares a setState call with a replace-only key; the camera,
 * the filters, the sort and the bench each have their own call.
 *
 * `cv` (the contract pin) is owned by features/contract. It is not in `exploreParsers`, so no function
 * here reads, writes or removes it (T-06-03-04).
 */

const PUSH = { history: 'push' } as const;
const REPLACE = { history: 'replace' } as const;

export const VIEWS = ['map', 'table'] as const;
export const LENSES = ['place', 'sound'] as const;
export const EVIDENCE_VALUES = ['acoustic_reference', 'location_only', 'has_recording', 'no_recording'] as const;
/** The Table view's columns (UI-SPEC "Table view"); `sort` names one of them. */
export const SORT_COLUMNS = ['site', 'status', 'place', 'dataset', 'evidence', 'recording', 'licence'] as const;
export const SORT_DIRECTIONS = ['asc', 'desc'] as const;

export type SortColumn = (typeof SORT_COLUMNS)[number];
export type SortDirection = (typeof SORT_DIRECTIONS)[number];
export type EvidenceValue = (typeof EVIDENCE_VALUES)[number];

export interface SortState {
  column: SortColumn;
  direction: SortDirection;
}

export const DEFAULT_SORT: SortState = { column: 'site', direction: 'asc' };

export { MAX_COMPARE };

const SORT_COLUMN_SET: ReadonlySet<string> = new Set(SORT_COLUMNS);
const SORT_DIRECTION_SET: ReadonlySet<string> = new Set(SORT_DIRECTIONS);
const EVIDENCE_SET: ReadonlySet<string> = new Set(EVIDENCE_VALUES);

/** `{column}:{asc|desc}`; a column or direction outside the fixed lists parses to null (the default). */
const parseAsSort = createParser<SortState>({
  parse(query) {
    const parts = query.split(':');
    if (parts.length !== 2) return null;
    const [column, direction] = parts as [string, string];
    if (!SORT_COLUMN_SET.has(column) || !SORT_DIRECTION_SET.has(direction)) return null;
    return { column: column as SortColumn, direction: direction as SortDirection };
  },
  serialize: (value) => `${value.column}:${value.direction}`,
  eq: (a, b) => a.column === b.column && a.direction === b.direction,
});

/** `1` is Exclude mode; anything else is Include (the default, so omitted from the URL). */
const parseAsExclude = createParser<boolean>({
  parse: (query) => (query === '1' ? true : null),
  serialize: () => '1',
});

/** `0` or `1`; absent means "derived" (open when the selected site has a clip), which is why it has no default. */
const parseAsBench = createParser<boolean>({
  parse: (query) => (query === '1' ? true : query === '0' ? false : null),
  serialize: (value) => (value ? '1' : '0'),
});

export const exploreParsers = {
  view: parseAsStringLiteral(VIEWS).withDefault('map').withOptions(PUSH),
  lens: parseAsStringLiteral(LENSES).withDefault('place').withOptions(PUSH),
  site: parseAsString.withOptions(PUSH),
  cluster: parseAsString.withOptions(PUSH),
  status: parseAsArrayOf(parseAsStringLiteral(HABITAT_STATUSES)).withDefault([]).withOptions(REPLACE),
  place: parseAsArrayOf(parseAsString).withDefault([]).withOptions(REPLACE),
  dataset: parseAsArrayOf(parseAsString).withDefault([]).withOptions(REPLACE),
  evidence: parseAsArrayOf(parseAsStringLiteral(EVIDENCE_VALUES)).withDefault([]).withOptions(REPLACE),
  status_x: parseAsExclude.withDefault(false).withOptions(REPLACE),
  place_x: parseAsExclude.withDefault(false).withOptions(REPLACE),
  dataset_x: parseAsExclude.withDefault(false).withOptions(REPLACE),
  evidence_x: parseAsExclude.withDefault(false).withOptions(REPLACE),
  sort: parseAsSort.withDefault(DEFAULT_SORT).withOptions(REPLACE),
  cmp: parseAsArrayOf(parseAsString).withDefault([]).withOptions(PUSH),
  bench: parseAsBench.withOptions(REPLACE),
  lat: parseAsFloat.withOptions(REPLACE),
  lng: parseAsFloat.withOptions(REPLACE),
  z: parseAsFloat.withOptions(REPLACE),
};

export type ExploreState = inferParserType<typeof exploreParsers>;
/** A set of changes to the URL: a key set to null is removed (it falls back to its default). */
export type ExplorePatch = { [K in keyof ExploreState]?: ExploreState[K] | null };

export type FacetId = 'status' | 'place' | 'dataset' | 'evidence';
export const FACET_IDS: readonly FacetId[] = ['status', 'place', 'dataset', 'evidence'];
const EXCLUDE_KEY = { status: 'status_x', place: 'place_x', dataset: 'dataset_x', evidence: 'evidence_x' } as const;

export interface FilterState {
  status: ExploreState['status'];
  place: string[];
  dataset: string[];
  evidence: EvidenceValue[];
  statusExclude: boolean;
  placeExclude: boolean;
  datasetExclude: boolean;
  evidenceExclude: boolean;
}

/** The eight filter keys of the state, as the one object the rail, the counts and the table read. */
export function filterStateOf(state: ExploreState): FilterState {
  return {
    status: state.status,
    place: state.place,
    dataset: state.dataset,
    evidence: state.evidence,
    statusExclude: state.status_x,
    placeExclude: state.place_x,
    datasetExclude: state.dataset_x,
    evidenceExclude: state.evidence_x,
  };
}

export function useExploreState() {
  return useQueryStates(exploreParsers);
}

const filterParsers = {
  status: exploreParsers.status,
  place: exploreParsers.place,
  dataset: exploreParsers.dataset,
  evidence: exploreParsers.evidence,
  status_x: exploreParsers.status_x,
  place_x: exploreParsers.place_x,
  dataset_x: exploreParsers.dataset_x,
  evidence_x: exploreParsers.evidence_x,
};

/**
 * The eight filter keys on their own subscription, so a pan (the camera keys) or a selection does not
 * re-render the rail or the workspace. The returned object keeps its identity while the filter values
 * are unchanged: it is rebuilt from a serialised key, so a memo that depends on it is not recomputed.
 */
export function useFilters(): FilterState {
  const [state] = useQueryStates(filterParsers);
  const current: FilterState = {
    status: state.status,
    place: state.place,
    dataset: state.dataset,
    evidence: state.evidence,
    statusExclude: state.status_x,
    placeExclude: state.place_x,
    datasetExclude: state.dataset_x,
    evidenceExclude: state.evidence_x,
  };
  const key = JSON.stringify(current);
  return useMemo(() => JSON.parse(key) as FilterState, [key]);
}

// ---- selection --------------------------------------------------------------

export interface Selection {
  /** The selected site id as written in the URL; it may not be a contract site (the caller validates it). */
  siteId: string | null;
  /** The selected place cluster slug as written in the URL; same caveat. */
  clusterId: string | null;
  selectSite: (id: string) => void;
  selectCluster: (slug: string) => void;
  clearSelection: () => void;
}

const selectionParsers = { site: exploreParsers.site, cluster: exploreParsers.cluster };

type SelectionState = { site: string | null; cluster: string | null };
type SelectionSetter = (update: (current: SelectionState) => Partial<SelectionState>) => unknown;

/**
 * The three selection writes. `site` and `cluster` are mutually exclusive, so each sets one and nulls the
 * other inside one update (one batch, one push). A write that would change nothing issues no update at
 * all, so a click on empty map with nothing selected, or a second click on the selected mark, adds no
 * history entry.
 */
function selectionWriters(setState: SelectionSetter) {
  return {
    selectSite: (id: string) => {
      void setState((current) => (current.site === id && current.cluster === null ? {} : { site: id, cluster: null }));
    },
    selectCluster: (slug: string) => {
      void setState((current) => (current.cluster === slug && current.site === null ? {} : { cluster: slug, site: null }));
    },
    clearSelection: () => {
      void setState((current) => (current.site === null && current.cluster === null ? {} : { site: null, cluster: null }));
    },
  };
}

/** The selection, read from and written to the URL. Selecting never moves focus. */
export function useSelection(): Selection {
  const [state, setState] = useQueryStates(selectionParsers);
  const writers = useMemo(() => selectionWriters(setState as unknown as SelectionSetter), [setState]);
  return { siteId: state.site, clusterId: state.cluster, ...writers };
}

// ---- camera -----------------------------------------------------------------

/** Decimals the camera is written with: about 100 m for lat and lng, and a hundredth of a zoom level. */
export const CAMERA_DECIMALS = { lat: 3, lng: 3, z: 2 } as const;
export const MIN_ZOOM = 0;
export const MAX_ZOOM = 19;

export interface Camera {
  lat: number;
  lng: number;
  z: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

/**
 * Round half away from zero at `decimals` places, working on the decimal text of the number so that
 * 1.0005 is 1.001 (multiplying first would give 1000.4999999999999 and round down). Never returns -0.
 */
function roundHalfAway(value: number, decimals: number): number {
  const magnitude = Math.abs(value);
  const text = String(magnitude);
  // Exponent notation (tiny or huge magnitudes) cannot take the text trick; plain scaling is fine there.
  const scaled = text.includes('e') ? magnitude * 10 ** decimals : Number(`${text}e${decimals}`);
  const rounded = Number(`${Math.round(scaled)}e-${decimals}`);
  const signed = Math.sign(value) * rounded;
  return signed === 0 ? 0 : signed;
}

/**
 * The camera as it is written to the URL: clamped (lat to [-90, 90], lng to [-180, 180], z to
 * [MIN_ZOOM, MAX_ZOOM]) and rounded half away from zero. A non-finite input is the caller's to drop.
 */
export function roundCamera(camera: Camera): Camera {
  return {
    lat: roundHalfAway(clamp(camera.lat, -90, 90), CAMERA_DECIMALS.lat),
    lng: roundHalfAway(clamp(camera.lng, -180, 180), CAMERA_DECIMALS.lng),
    z: roundHalfAway(clamp(camera.z, MIN_ZOOM, MAX_ZOOM), CAMERA_DECIMALS.z),
  };
}

/** True when two cameras round to different URL values on any axis (the rounding step is the threshold). */
export function cameraDiffers(a: Camera, b: Camera): boolean {
  const half = (decimals: number) => 10 ** -decimals / 2;
  return (
    Math.abs(a.lat - b.lat) >= half(CAMERA_DECIMALS.lat) ||
    Math.abs(a.lng - b.lng) >= half(CAMERA_DECIMALS.lng) ||
    Math.abs(a.z - b.z) >= half(CAMERA_DECIMALS.z)
  );
}

const cameraParsers = { lat: exploreParsers.lat, lng: exploreParsers.lng, z: exploreParsers.z };

export interface CameraState {
  /** The URL camera, clamped and rounded; null unless all of `lat`, `lng` and `z` are present and finite. */
  camera: Camera | null;
  /** Write the camera (rounded) with history replace. Never batched with a selection write. */
  writeCamera: (camera: Camera) => void;
}

/**
 * The camera keys on their own subscription, so a component that only needs the camera does not
 * re-render on a selection and the other way round. `writeCamera` is its own call with
 * `{ history: 'replace' }`: a pan or zoom must never add a history entry, and must never ride along
 * with a push (RESEARCH Pitfall 3).
 */
/** True on the workspace route; the camera is only ever written while the browser is on it. */
function onExplore(pathname: string): boolean {
  return pathname === '/explore' || pathname.startsWith('/explore/');
}

export function useCamera(): CameraState {
  const [raw, setRaw] = useQueryStates(cameraParsers);
  const { lat, lng, z } = raw;
  const camera = useMemo<Camera | null>(() => {
    if (lat === null || lng === null || z === null) return null;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || !Number.isFinite(z)) return null;
    return roundCamera({ lat, lng, z });
  }, [lat, lng, z]);
  const writeCamera = useCallback(
    (next: Camera) => {
      // A client-side navigation away (the header links) can land a late moveend after the URL has already
      // changed; writing then would put the Explore camera on the next page's address.
      if (typeof window !== 'undefined' && !onExplore(window.location.pathname)) return;
      void setRaw(roundCamera(next), { history: 'replace' });
    },
    [setRaw],
  );
  return { camera, writeCamera };
}

// ---- actions ----------------------------------------------------------------

export interface ExploreActions {
  selectSite: (id: string) => void;
  selectCluster: (slug: string) => void;
  clearSelection: () => void;
  setFacet: <F extends FacetId>(facet: F, values: FilterState[F]) => void;
  /** Exclude mode on (true) or off (false) for one facet card. */
  setFacetMode: (facet: FacetId, exclude: boolean) => void;
  clearFilters: () => void;
  setSort: (sort: SortState) => void;
  /** `true` open, `false` collapsed, `null` back to the derived default. */
  setBench: (open: boolean | null) => void;
  setView: (view: (typeof VIEWS)[number]) => void;
  setLens: (lens: (typeof LENSES)[number]) => void;
  /** Add the id to the compare set, or remove it when present; a site that cannot join (no recording, set full) is ignored. */
  toggleCompare: (id: string) => void;
  /** Apply a sanitize patch: one call, history replace. */
  applyPatch: (patch: ExplorePatch) => void;
}

const CLEAR_FILTERS: ExplorePatch = {
  status: null,
  place: null,
  dataset: null,
  evidence: null,
  status_x: null,
  place_x: null,
  dataset_x: null,
  evidence_x: null,
};

/** Every write the workspace makes to the URL, each with the history behaviour the key table assigns. */
export function useExploreActions(): ExploreActions {
  const [, setState] = useExploreState();
  return useMemo<ExploreActions>(() => {
    const selection = selectionWriters(setState as unknown as SelectionSetter);
    return {
      ...selection,
      setFacet: (facet, values) => {
        void setState({ [facet]: values } as ExplorePatch, REPLACE);
      },
      setFacetMode: (facet, exclude) => {
        void setState({ [EXCLUDE_KEY[facet]]: exclude } as ExplorePatch, REPLACE);
      },
      clearFilters: () => {
        void setState(CLEAR_FILTERS, REPLACE);
      },
      setSort: (sort) => {
        void setState({ sort }, REPLACE);
      },
      setBench: (open) => {
        void setState({ bench: open }, REPLACE);
      },
      setView: (view) => {
        void setState({ view }, PUSH);
      },
      setLens: (lens) => {
        void setState({ lens }, PUSH);
      },
      toggleCompare: (id) => {
        void setState((current) => {
          if (current.cmp.includes(id)) return { cmp: current.cmp.filter((member) => member !== id) };
          return compareAddReason(id, current.cmp, recordedSiteIds()) === null ? { cmp: [...current.cmp, id] } : {};
        }, PUSH);
      },
      applyPatch: (patch) => {
        void setState(patch, REPLACE);
      },
    };
  }, [setState]);
}

// ---- validation ---------------------------------------------------------------

export interface SanitizeContext {
  sites: readonly ContractSite[];
  /** The site ids with a committed recording (`recordedSiteIds()`). */
  recorded: ReadonlySet<string>;
  /** The contract version the sites belong to, for the notice wording. */
  version: number | undefined;
  /**
   * The query string as it is in the address bar. The parsers silently drop what they cannot read (an
   * unknown literal, a sort that names no column, a stray empty list), so the parsed state alone cannot
   * say the URL is dirty; with `raw`, any explore key whose text is not the canonical form of the
   * sanitised state is included in the patch. Keys outside `exploreParsers` (`cv`) are never compared.
   */
  raw?: URLSearchParams | null;
}

export interface SanitizeResult {
  /** The changes that make the URL valid and canonical, or null when it already is (issue no replace). */
  patch: ExplorePatch | null;
  /** Polite messages for what was dropped, in the order found. */
  notices: string[];
}

const serializeExplore = createSerializer(exploreParsers);

function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) return a.length === b.length && a.every((value, index) => value === b[index]);
  if (typeof a === 'object' && a !== null && typeof b === 'object' && b !== null) {
    const left = a as Record<string, unknown>;
    const right = b as Record<string, unknown>;
    const keys = Object.keys(left);
    return keys.length === Object.keys(right).length && keys.every((key) => left[key] === right[key]);
  }
  return a === b;
}

function sortedKnown<T extends string>(values: readonly T[], known: ReadonlySet<string>): T[] {
  return [...new Set(values)].filter((value) => known.has(value)).sort();
}

/**
 * Validate the parsed URL state against the loaded contract and the audio manifest (06-03). Unknown
 * ids, unknown filter values, a malformed sort, a cmp id without a recording, more than three cmp ids and
 * an unusable camera are dropped; list keys are written in canonical order without duplicates (status in
 * the ordinal order, place, dataset and evidence sorted, cmp in insertion order because it assigns the
 * slots A, B and C). The result is one patch for one replace, never several.
 */
export function sanitizeExploreState(state: ExploreState, ctx: SanitizeContext): SanitizeResult {
  const siteIds = new Set(ctx.sites.map((site) => site.site_id));
  const places = new Set(placeSlugs(ctx.sites));
  const datasets = new Set(datasetIds(ctx.sites));
  const within = ctx.version === undefined ? '' : ` in contract v${ctx.version}`;
  const notices: string[] = [];
  const next: ExploreState = { ...state };

  // Selection: an unknown id is no selection; when both are present the site wins.
  if (next.site !== null && !siteIds.has(next.site)) {
    notices.push(`No site with the id “${echoValue(next.site)}”${within}.`);
    next.site = null;
  }
  if (next.cluster !== null && !places.has(next.cluster)) {
    notices.push(`No cluster with the id “${echoValue(next.cluster)}”${within}.`);
    next.cluster = null;
  }
  if (next.site !== null && next.cluster !== null) next.cluster = null;

  // Filters: known values only, no duplicates, canonical order.
  next.status = HABITAT_STATUSES.filter((status) => state.status.includes(status));
  next.place = sortedKnown(state.place, places);
  next.dataset = sortedKnown(state.dataset, datasets);
  next.evidence = sortedKnown(state.evidence, EVIDENCE_SET);

  // Compare: only sites with a recording, no duplicates, at most MAX_COMPARE, insertion order kept.
  const seen = new Set<string>();
  const cmp: string[] = [];
  const unrecorded: string[] = [];
  for (const id of state.cmp) {
    if (seen.has(id)) continue;
    seen.add(id);
    if (!siteIds.has(id) || !ctx.recorded.has(id)) {
      unrecorded.push(id);
      continue;
    }
    if (cmp.length < MAX_COMPARE) cmp.push(id);
  }
  // One notice however many ids a link carries: each notice is drawn and announced.
  if (unrecorded.length > 0) {
    const more = unrecorded.length > 1 ? ` and ${unrecorded.length - 1} more` : '';
    notices.push(`Removed ${echoValue(unrecorded[0]!)}${more} from compare: no recording.`);
  }
  next.cmp = cmp;

  // Sort: a column or direction outside the fixed lists is the default.
  if (!SORT_COLUMN_SET.has(state.sort.column) || !SORT_DIRECTION_SET.has(state.sort.direction)) next.sort = DEFAULT_SORT;

  // Camera: all three finite, clamped and rounded, or none (a camera with a missing axis is ignored).
  if (state.lat !== null && state.lng !== null && state.z !== null && [state.lat, state.lng, state.z].every(Number.isFinite)) {
    const rounded = roundCamera({ lat: state.lat, lng: state.lng, z: state.z });
    next.lat = rounded.lat;
    next.lng = rounded.lng;
    next.z = rounded.z;
  } else {
    next.lat = null;
    next.lng = null;
    next.z = null;
  }

  const patch: ExplorePatch = {};
  const keys = Object.keys(exploreParsers) as (keyof ExploreState)[];
  for (const key of keys) {
    if (!sameValue(state[key], next[key])) (patch as Record<string, unknown>)[key] = next[key];
  }

  // Raw text the parsers dropped without the state changing.
  if (ctx.raw != null) {
    const canonical = new URLSearchParams(serializeExplore(next));
    for (const key of keys) {
      if (key in patch) continue;
      if (ctx.raw.get(key) !== canonical.get(key)) (patch as Record<string, unknown>)[key] = next[key];
    }
  }

  return { patch: Object.keys(patch).length === 0 ? null : patch, notices };
}
