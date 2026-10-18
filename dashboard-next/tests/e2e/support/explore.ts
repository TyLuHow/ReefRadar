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
