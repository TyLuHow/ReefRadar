import { clusterSlug } from '../../../src/features/explore/ids';

/**
 * What the /explore screenshot spec (tests/e2e/explore-shots.spec.ts, 06-16) captures, and the file name of every
 * capture. The baseline-set guard of plan 06-18 builds the expected directory listing from this module, so the spec
 * and that guard can never disagree about the names.
 *
 * Two sets, both in the explore-shots Playwright project:
 *  - the Atlas workspace itself, /explore at the four review widths in five states (EXPLORE_STATES);
 *  - the five cells of the explore-workspace fixtures section (06-15) in the two alternate directions, Nocturne and
 *    Poster, at the widest and the narrowest width (EXPLORE_ALTERNATE_CELLS). /explore itself ships Atlas only, so this
 *    is the only place the workspace is reviewed in the other directions.
 *
 * This module holds names, sizes and URL builders only (no browser imports), so a unit test can import it. Every URL
 * is computed from the contract sites passed in: no site id other than the one selected state's anchor, no place
 * slug and no dataset id is typed. Every URL carries an explicit camera, so a capture never depends on where the
 * map would otherwise fit itself.
 */

export interface ShotWidth {
  label: string;
  width: number;
  height: number;
}

/** The four widths of the owner's review set. Heights are the viewport. */
export const EXPLORE_SHOT_WIDTHS: readonly ShotWidth[] = [
  { label: '1440', width: 1440, height: 900 },
  { label: '1024', width: 1024, height: 768 },
  { label: '768', width: 768, height: 1024 },
  { label: '390', width: 390, height: 844 },
];

/** The suffix Playwright adds under the explore-shots snapshot template on Linux (the CI image). */
export const EXPLORE_SNAPSHOT_SUFFIX = '-explore-shots-linux.png';

/** The part of a contract site these builders read. */
export interface ShotSite {
  site_id: string;
  region: string;
  dataset_id: string;
  status: string;
  latitude: number;
  longitude: number;
}

interface UrlCamera {
  lat: number;
  lng: number;
  z: number;
}

/** The site every state that selects one opens on (the same site the fixtures section selects). */
const SELECTED_SITE_ID = 'ind_H1';
const PLACE_ZOOM = 9;
/** A nominal Atlas size (px) for fitting a group of sites; the same numbers as the fixtures section's fit (06-15). */
const NOMINAL_ATLAS = { width: 480, height: 700, padding: 48 } as const;
const MAX_FIT_ZOOM = 15;

function mercatorY(lat: number): number {
  const radians = (lat * Math.PI) / 180;
  return Math.log(Math.tan(Math.PI / 4 + radians / 2));
}

/**
 * The camera that fits the sites in the nominal Atlas: the middle of their bounds (Mercator for the latitude) at the
 * largest zoom, to a hundredth, that keeps every site inside the padding. The same maths as `fitCamera` of the
 * fixtures section (src/features/fixtures/sections/ExploreWorkspaceSection.tsx), repeated here because that module is a
 * React client component a Playwright worker should not import.
 */
export function fitSitesCamera(sites: readonly ShotSite[]): UrlCamera {
  const lats = sites.map((site) => site.latitude);
  const lngs = sites.map((site) => site.longitude);
  const [minLat, maxLat] = [Math.min(...lats), Math.max(...lats)];
  const [minLng, maxLng] = [Math.min(...lngs), Math.max(...lngs)];
  const spanLng = Math.max(maxLng - minLng, 1e-6);
  const spanY = Math.max(mercatorY(maxLat) - mercatorY(minLat), 1e-9);
  const usableWidth = NOMINAL_ATLAS.width - 2 * NOMINAL_ATLAS.padding;
  const usableHeight = NOMINAL_ATLAS.height - 2 * NOMINAL_ATLAS.padding;
  const zoomForWidth = Math.log2((usableWidth * 360) / (512 * spanLng));
  const zoomForHeight = Math.log2((usableHeight * 2 * Math.PI) / (512 * spanY));
  const zoom = Math.min(MAX_FIT_ZOOM, zoomForWidth, zoomForHeight);
  const centreY = (mercatorY(maxLat) + mercatorY(minLat)) / 2;
  const lat = (Math.atan(Math.sinh(centreY)) * 180) / Math.PI;
  return { lat, lng: (minLng + maxLng) / 2, z: Math.floor(zoom * 100) / 100 };
}

/** The camera as the address writes it (lat and lng to three decimals, z to two). */
function cameraQuery(camera: UrlCamera): string {
  return `lat=${camera.lat.toFixed(3)}&lng=${camera.lng.toFixed(3)}&z=${camera.z.toFixed(2)}`;
}

/** The selected site: the fixed id when the contract has it, otherwise the first site. */
function selectedSite(sites: readonly ShotSite[]): ShotSite {
  const found = sites.find((site) => site.site_id === SELECTED_SITE_ID) ?? sites[0];
  if (found === undefined) throw new Error('The explore-shots states need at least one contract site');
  return found;
}

function siteCamera(site: ShotSite): UrlCamera {
  return { lat: site.latitude, lng: site.longitude, z: PLACE_ZOOM };
}

/**
 * A dataset and status pair that no site has, found by looking: every (dataset, status) combination of the contract,
 * in code-point order, until one matches no site. Throws when every combination has a site, so the "empty" state can
 * never silently show sites.
 */
export function emptyFilter(sites: readonly ShotSite[]): { dataset: string; status: string } {
  const datasets = [...new Set(sites.map((site) => site.dataset_id))].sort();
  const statuses = [...new Set(sites.map((site) => site.status))].sort();
  for (const dataset of datasets) {
    for (const status of statuses) {
      const hit = sites.some((site) => site.dataset_id === dataset && site.status === status);
      if (!hit) return { dataset, status };
    }
  }
  throw new Error('Every dataset has a site of every status: no empty filter result can be built from this contract');
}

export interface ExploreState {
  /** The state's id, used in the capture name and the test title. */
  id: 'place-selected' | 'sound' | 'table' | 'cluster' | 'empty';
  /** One line for the test title and the SUMMARY. */
  description: string;
  /** False when the page builds no Atlas (the Table view is a table, not a map), so a capture waits for the table instead. */
  atlas: boolean;
  /** The query string (with its leading "?") that opens the state, computed from the contract sites. */
  query: (sites: readonly ShotSite[]) => string;
}

export const EXPLORE_STATES: readonly ExploreState[] = [
  {
    id: 'place-selected',
    description: 'place lens with a site selected',
    atlas: true,
    query: (sites) => {
      const site = selectedSite(sites);
      return `?site=${site.site_id}&${cameraQuery(siteCamera(site))}`;
    },
  },
  {
    id: 'sound',
    description: 'sound lens with a site selected',
    atlas: true,
    query: (sites) => {
      const site = selectedSite(sites);
      return `?lens=sound&site=${site.site_id}&${cameraQuery(siteCamera(site))}`;
    },
  },
  {
    id: 'table',
    description: 'Table view with a site selected',
    atlas: false,
    query: (sites) => {
      const site = selectedSite(sites);
      return `?view=table&site=${site.site_id}&${cameraQuery(siteCamera(site))}`;
    },
  },
  {
    id: 'cluster',
    description: 'a place cluster selected',
    atlas: true,
    query: (sites) => {
      const slug = clusterSlug(selectedSite(sites).region);
      const members = sites.filter((site) => clusterSlug(site.region) === slug);
      return `?cluster=${slug}&${cameraQuery(fitSitesCamera(members))}`;
    },
  },
  {
    id: 'empty',
    description: 'a filter result with no sites',
    atlas: true,
    query: (sites) => {
      const { dataset, status } = emptyFilter(sites);
      return `?dataset=${dataset}&status=${status}&${cameraQuery(fitSitesCamera(sites))}`;
    },
  },
];

/** The cells of the explore-workspace fixtures section (06-15), by their `data-fixture-state`. */
export const EXPLORE_ALTERNATE_CELLS: readonly string[] = ['place-selected', 'sound', 'table', 'cluster', 'filters'];

export const EXPLORE_ALTERNATE_DIRECTIONS = ['nocturne', 'poster'] as const;
export type ExploreAlternateDirection = (typeof EXPLORE_ALTERNATE_DIRECTIONS)[number];

/** The two widths the alternate directions are captured at. */
export const EXPLORE_ALTERNATE_WIDTH_LABELS = ['1440', '390'] as const;

export const EXPLORE_ALTERNATE_WIDTHS: readonly ShotWidth[] = EXPLORE_SHOT_WIDTHS.filter((width) =>
  (EXPLORE_ALTERNATE_WIDTH_LABELS as readonly string[]).includes(width.label),
);

export interface ExploreShotName {
  /** The Atlas state id, or the fixtures cell id for an alternate capture. */
  id: string;
  /** Absent for an Atlas capture. */
  direction?: ExploreAlternateDirection;
  width: ShotWidth;
}

/** The screenshot name as passed to toHaveScreenshot (the project, platform and extension are appended). */
export function exploreShotName({ id, direction, width }: ExploreShotName): string {
  return direction === undefined
    ? `explore-${id}-atlas-${width.label}.png`
    : `explore-workspace-${id}-${direction}-${width.label}.png`;
}

export interface AtlasExploreShot {
  state: ExploreState;
  width: ShotWidth;
  name: string;
}

export interface AlternateExploreShot {
  cell: string;
  direction: ExploreAlternateDirection;
  width: ShotWidth;
  name: string;
}

/** Every Atlas capture: each state at each of the four widths. */
export const EXPLORE_ATLAS_SHOTS: readonly AtlasExploreShot[] = EXPLORE_STATES.flatMap((state) =>
  EXPLORE_SHOT_WIDTHS.map((width) => ({ state, width, name: exploreShotName({ id: state.id, width }) })),
);

/** Every alternate-direction capture: each fixtures cell, per direction, at 1440 and 390. */
export const EXPLORE_ALTERNATE_SHOTS: readonly AlternateExploreShot[] = EXPLORE_ALTERNATE_DIRECTIONS.flatMap((direction) =>
  EXPLORE_ALTERNATE_WIDTHS.flatMap((width) =>
    EXPLORE_ALTERNATE_CELLS.map((cell) => ({ cell, direction, width, name: exploreShotName({ id: cell, direction, width }) })),
  ),
);

/** Every screenshot name the spec produces, with the Linux snapshot suffix, as the baseline directory should list them. */
export function expectedExploreBaselineFiles(): string[] {
  return [...EXPLORE_ATLAS_SHOTS, ...EXPLORE_ALTERNATE_SHOTS].map((shot) => shot.name.replace(/\.png$/, EXPLORE_SNAPSHOT_SUFFIX));
}
