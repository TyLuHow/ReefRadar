import { expect, type Page } from '@playwright/test';
import { mockApi } from './mock-api';

/**
 * Shared helpers for the /explore specs (06-01).
 *
 * Every explore spec installs mockApi (the contract is served from the committed files, no API Gateway
 * call) and stubs the OSM tile host, so CI never reaches tile.openstreetmap.org (the OSM tile usage
 * policy) and the map is deterministic. mockApi serves contract v1 by default (`latest-v1.json`): the
 * same sites, embeddings, projection and coverage flags as v2, so the explore specs run against v1.
 * The map instance is read from window.__exploreMap, a hook that exists only when the build ran with
 * the e2e hook flag (playwright.config.ts).
 */

export const TRANSPARENT_PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=',
  'base64',
);

/** Fulfil every OSM tile request with a 1 x 1 transparent PNG, or abort it (the "tiles failed" state). */
export async function stubOsmTiles(page: Page, mode: 'png' | 'abort' = 'png'): Promise<void> {
  await page.route(/tile\.openstreetmap\.org/, (route) =>
    mode === 'abort' ? route.abort() : route.fulfill({ status: 200, contentType: 'image/png', body: TRANSPARENT_PNG }),
  );
}

export async function hasWebGL2(page: Page): Promise<boolean> {
  return page.evaluate(() => document.createElement('canvas').getContext('webgl2') !== null);
}

interface ExploreWindow {
  __exploreMap?: {
    loaded(): boolean;
    getZoom(): number;
    getCenter(): { lng: number; lat: number };
  };
}

/** Install the mocks, open /explore/ with an optional query (with its leading "?"), and wait for the map to load. */
export async function openExplore(page: Page, query = ''): Promise<void> {
  await mockApi(page);
  await stubOsmTiles(page);
  await page.goto(`/explore/${query}`, { waitUntil: 'load' });
  await expect(page.getByRole('region', { name: 'Atlas' })).toBeVisible();
  if (await hasWebGL2(page)) {
    await page.waitForFunction(
      () => {
        const map = (window as unknown as ExploreWindow).__exploreMap;
        return map !== undefined && map.loaded();
      },
      undefined,
      { timeout: 30_000 },
    );
  }
}

/** The camera, read from the live map. */
export async function exploreMapState(page: Page): Promise<{ zoom: number; lng: number; lat: number }> {
  return page.evaluate(() => {
    const map = (window as unknown as ExploreWindow).__exploreMap;
    if (map === undefined) throw new Error('window.__exploreMap is not set: was the build made with the e2e hook flag?');
    const center = map.getCenter();
    return { zoom: map.getZoom(), lng: center.lng, lat: center.lat };
  });
}

interface Placed {
  site_id: string;
  latitude: number;
  longitude: number;
}

function haversineKm(a: Placed, b: Placed): number {
  const rad = (degrees: number) => (degrees * Math.PI) / 180;
  const dLat = rad(b.latitude - a.latitude);
  const dLng = rad(b.longitude - a.longitude);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(h));
}

/**
 * The site whose nearest other site is farthest away (ties by site_id), so a test that clicks one mark
 * never lands on a neighbour's overlapping hit area.
 */
export function isolatedSite<T extends Placed>(sites: readonly T[]): T {
  let best: { site: T; nearest: number } | undefined;
  for (const site of sites) {
    let nearest = Infinity;
    for (const other of sites) {
      if (other.site_id !== site.site_id) nearest = Math.min(nearest, haversineKm(site, other));
    }
    if (
      best === undefined ||
      nearest > best.nearest ||
      (nearest === best.nearest && site.site_id < best.site.site_id)
    ) {
      best = { site, nearest };
    }
  }
  if (best === undefined) throw new Error('isolatedSite needs at least two sites');
  return best.site;
}

/** The length of the page's session history (it grows by one for every pushed entry, not for a replace). */
export async function historyLength(page: Page): Promise<number> {
  return page.evaluate(() => window.history.length);
}

/** One query parameter of the current URL, or null when it is absent. */
export function searchParam(page: Page, key: string): string | null {
  return new URL(page.url()).searchParams.get(key);
}

// ---- Web Mercator pixel maths (MapLibre uses 512 px tiles) ------------------

const TILE = 512;

function toPixel(lng: number, lat: number, zoom: number): { x: number; y: number } {
  const size = TILE * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return {
    x: ((lng + 180) / 360) * size,
    y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size,
  };
}

function fromPixel(x: number, y: number, zoom: number): { lng: number; lat: number } {
  const size = TILE * 2 ** zoom;
  const lng = (x / size) * 360 - 180;
  const lat = (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI;
  return { lng, lat };
}

interface Regioned extends Placed {
  region: string;
}

/**
 * Two sites of one region, for a test that clicks two marks one straight after the other: at `zoom`
 * their projected distance is between 80 and 400 px, and no other site lies within 30 px of either, so
 * neither click can land on a neighbour's hit area. `camera` is the Web Mercator midpoint of the pair.
 * Among the candidates the pair closest to 200 px apart wins; ties by the two site ids.
 */
export function separatedPair<T extends Regioned>(
  sites: readonly T[],
  zoom: number,
): { a: T; b: T; camera: { lat: number; lng: number; z: number } } {
  const px = new Map(sites.map((site) => [site.site_id, toPixel(site.longitude, site.latitude, zoom)]));
  const distance = (one: T, other: T) => {
    const p = px.get(one.site_id)!;
    const q = px.get(other.site_id)!;
    return Math.hypot(p.x - q.x, p.y - q.y);
  };
  const alone = (site: T) => sites.every((other) => other.site_id === site.site_id || distance(site, other) >= 30);
  const ordered = [...sites].sort((s, t) => (s.site_id < t.site_id ? -1 : s.site_id > t.site_id ? 1 : 0));
  let best: { a: T; b: T; score: number } | undefined;
  for (const [index, a] of ordered.entries()) {
    for (const b of ordered.slice(index + 1)) {
      if (a.region !== b.region) continue;
      const d = distance(a, b);
      if (d < 80 || d > 400 || !alone(a) || !alone(b)) continue;
      const score = Math.abs(d - 200);
      if (best === undefined || score < best.score) best = { a, b, score };
    }
  }
  if (best === undefined) {
    throw new Error(`no two sites of one region are 80 to 400 px apart, each alone within 30 px, at zoom ${zoom}`);
  }
  const p = px.get(best.a.site_id)!;
  const q = px.get(best.b.site_id)!;
  const middle = fromPixel((p.x + q.x) / 2, (p.y + q.y) / 2, zoom);
  return { a: best.a, b: best.b, camera: { lat: middle.lat, lng: middle.lng, z: zoom } };
}
