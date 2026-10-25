import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { exploreMapState, hasWebGL2, historyLength, isolatedSite, openExplore, searchParam, stubOsmTiles } from './support/explore';
import { CLUSTER_MAX_ZOOM, MARK_SPACING, SITE_FLY_ZOOM, WORLD_MAX_ZOOM } from '../../src/features/explore/geometry';

/**
 * The /explore workspace, tracer slice (06-01): click a site on the map and the URL, the mark's ring and
 * the docked Inspector change together. The same file settles two assumptions before later plans build on
 * the mark layer: A1 (wheel, drag and click on overlay marks reach MapLibre correctly) and A3 (a view
 * transition over the live map canvas completes).
 *
 * Every test installs mockApi and stubs the OSM tile host through openExplore; the specs run against
 * contract v1 (the default pointer fixture), which has the same sites as v2.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  region: string;
  location_label: string;
  latitude: number;
  longitude: number;
  licence: string;
  dataset_id: string;
  dataset_name: string;
  status: 'degraded' | 'restored_early' | 'restored_mid' | 'healthy' | 'unknown';
  reference_role: 'acoustic_reference' | 'location_only';
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: SiteRow[] }).sites;
const TARGET = isolatedSite(SITES);

/** The real-render tests need WebGL2: a machine without it skips them, CI (which sets CI) fails instead. */
async function requireWebGL2(page: Page) {
  const available = await hasWebGL2(page);
  test.info().annotations.push({ type: 'webgl2', description: available ? 'WebGL2 available' : 'WebGL2 NOT available' });
  if (process.env.CI) {
    expect(available, 'CI image must provide WebGL2 (software GL); the explore map tests may not be skipped in CI').toBe(true);
  } else {
    test.skip(!available, 'No WebGL2 in this browser: the real-render branch cannot run here.');
  }
}

const centred = `?lat=${TARGET.latitude}&lng=${TARGET.longitude}&z=12`;

function markOf(page: Page) {
  return page.getByRole('button', { name: new RegExp(`^${TARGET.site_id},`) });
}

async function centreOf(locator: ReturnType<typeof markOf>) {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('the mark has no bounding box');
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

function siteParam(page: Page): string | null {
  return new URL(page.url()).searchParams.get('site');
}

test.describe('explore workspace', () => {
  test('tracer: selecting a site updates URL, ring and Inspector', async ({ page }) => {
    await openExplore(page, centred);
    await requireWebGL2(page);

    const mark = markOf(page);
    await expect(mark).toBeVisible();
    await expect(mark).toHaveAttribute('aria-pressed', 'false');
    await mark.click();

    await expect.poll(() => siteParam(page)).toBe(TARGET.site_id);
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    // Selection never moves focus: the clicked mark keeps it.
    await expect(mark).toBeFocused();
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);

    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector).toContainText(TARGET.site_id);
    await expect(inspector).toContainText('Assigned by');
    await expect(inspector).toContainText(TARGET.licence);
    // Every new-tab link in the source block carries rel="noopener noreferrer" (the dataset link at least).
    const newTabLinks = inspector.locator('a[target="_blank"]');
    expect(await newTabLinks.count()).toBeGreaterThan(0);
    for (const link of await newTabLinks.all()) await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  test('renders its own header without the legacy Navbar and Footer', async ({ page }) => {
    await openExplore(page, centred);
    // The instrument header's "Primary" navigation is the only navigation; the legacy Footer is absent.
    await expect(page.getByRole('navigation')).toHaveCount(1);
    await expect(page.getByRole('navigation', { name: 'Primary' })).toBeVisible();
    await expect(page.getByRole('contentinfo')).toHaveCount(0);
  });

  test('every contract site is a button; a location-only site says so in its name and draws dashed', async ({ page }) => {
    await openExplore(page, centred);
    await requireWebGL2(page);
    const marks = page.locator('[data-mark-layer] button[data-mark]');
    await expect(marks).toHaveCount(SITES.length);
    const locationOnly = SITES.filter((site) => site.reference_role === 'location_only');
    expect(locationOnly.length).toBeGreaterThan(0);
    await expect(page.getByRole('button', { name: /, location only$/ })).toHaveCount(locationOnly.length);
    const dashed = marks.locator('path[stroke-dasharray]');
    await expect(dashed).toHaveCount(locationOnly.length);
  });

  test('A1: wheel over a mark zooms, drag from a mark pans, empty click clears', async ({ page }) => {
    await openExplore(page, centred);
    await requireWebGL2(page);

    const mark = markOf(page);
    await expect(mark).toBeVisible();
    const at = await centreOf(mark);

    // Wheel over the mark zooms the map.
    const before = await exploreMapState(page);
    await page.mouse.move(at.x, at.y);
    await page.mouse.wheel(0, -400);
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThan(before.zoom);

    // A drag that starts on the mark pans the map and selects nothing.
    const afterZoom = await exploreMapState(page);
    const grab = await centreOf(mark);
    await page.mouse.move(grab.x, grab.y);
    await page.mouse.down();
    await page.mouse.move(grab.x + 120, grab.y, { steps: 12 });
    await page.mouse.up();
    await expect.poll(async () => Math.abs((await exploreMapState(page)).lng - afterZoom.lng)).toBeGreaterThan(0);
    expect(siteParam(page)).toBeNull();
    await expect(mark).toHaveAttribute('aria-pressed', 'false');

    // A click on the mark selects it; a click on empty map, away from every mark, clears the selection.
    await mark.click();
    await expect.poll(() => siteParam(page)).toBe(TARGET.site_id);
    const selected = await centreOf(mark);
    await page.mouse.click(selected.x - 200, selected.y);
    await expect.poll(() => siteParam(page)).toBeNull();
    await expect(mark).toHaveAttribute('aria-pressed', 'false');
  });

  test('A3: a view transition over the map canvas completes', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    await openExplore(page, centred);
    await requireWebGL2(page);
    await expect(markOf(page)).toBeVisible();

    const outcome = await page.evaluate(async () => {
      if (typeof document.startViewTransition !== 'function') return 'unsupported';
      const section = document.querySelector('section[aria-label="Atlas"]');
      if (section === null) return 'no-atlas';
      const transition = document.startViewTransition(() => {
        section.toggleAttribute('data-probe');
      });
      const timeout = new Promise<string>((resolve) => setTimeout(() => resolve('timeout'), 2000));
      const finished = transition.finished.then(
        () => 'finished',
        (error: unknown) => `rejected: ${String(error)}`,
      );
      return Promise.race([finished, timeout]);
    });
    test.info().annotations.push({ type: 'view-transition', description: outcome });
    expect(outcome).toBe('finished');

    // The map is still loaded and its marks are still there.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __exploreMap?: { loaded(): boolean } }).__exploreMap?.loaded() ?? false))
      .toBe(true);
    await expect(markOf(page)).toBeVisible();
    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter((text) => !/client-error|favicon/i.test(text))).toEqual([]);
  });
});

/** "{n} sites", or "1 site": the count line's wording, with the numbers computed in the test. */
function sitesWord(n: number): string {
  return `${n} ${n === 1 ? 'site' : 'sites'}`;
}

function row(page: Page, facet: string, value: string) {
  return page.locator(`[data-facet-row="${facet}:${value}"]`);
}

/**
 * A camera at the sites level of the semantic zoom, so every contract site is a mark. The default camera
 * fits all sites at the world level, where the Atlas draws one hexagon per place instead (06-05).
 */
const SITES_LEVEL = `lat=0&lng=0&z=${CLUSTER_MAX_ZOOM}`;

test.describe('explore filter rail', () => {
  test('filters: a status narrows the map, the count and the URL', async ({ page }) => {
    await openExplore(page, `?${SITES_LEVEL}`);
    await requireWebGL2(page);

    const total = SITES.length;
    const healthy = SITES.filter((site) => site.status === 'healthy').length;
    expect(healthy).toBeGreaterThan(0);
    expect(healthy).toBeLessThan(total);

    // No filter: every site, the plain count line.
    await expect(page.locator('[data-mark-layer] button[data-mark]')).toHaveCount(total);
    const countLine = page.locator('[data-count-line]');
    await expect(countLine).toHaveText(sitesWord(total));

    const rail = page.getByRole('complementary', { name: 'Filters' });
    await expect(rail).toBeVisible();
    const before = await historyLength(page);
    const healthyRow = row(page, 'status', 'healthy');
    await expect(healthyRow).toHaveAttribute('aria-pressed', 'false');
    await healthyRow.click();

    await expect.poll(() => searchParam(page, 'status')).toBe('healthy');
    // A filter is a history replace: Back leaves /explore instead of stepping through filter changes.
    expect(await historyLength(page)).toBe(before);
    await expect(healthyRow).toHaveAttribute('aria-pressed', 'true');
    await expect(countLine).toHaveText(`${healthy} of ${sitesWord(total)}`);
    await expect(page.locator('[data-mark-layer] button[data-mark]')).toHaveCount(healthy);
  });

  test('filters: exclude mode, zero-count rows and the empty state', async ({ page }) => {
    await openExplore(page, `?${SITES_LEVEL}`);
    await requireWebGL2(page);

    const total = SITES.length;
    const healthy = SITES.filter((site) => site.status === 'healthy').length;
    const marks = page.locator('[data-mark-layer] button[data-mark]');
    const countLine = page.locator('[data-count-line]');
    const statusCard = page.locator('[data-facet="status"]');

    // The Include/Exclude toggle is disabled until a value is chosen.
    await expect(statusCard.getByRole('radio', { name: 'Exclude' })).toBeDisabled();
    await expect(statusCard.getByRole('radio', { name: 'Include' })).toBeDisabled();

    // Choose Healthy, then switch the card to Exclude: the URL records the mode and the count is the rest.
    await row(page, 'status', 'healthy').click();
    await expect.poll(() => searchParam(page, 'status')).toBe('healthy');
    const exclude = statusCard.getByRole('radio', { name: 'Exclude' });
    await expect(exclude).toBeEnabled();
    await exclude.click();
    await expect.poll(() => searchParam(page, 'status_x')).toBe('1');
    await expect(countLine).toHaveText(`${total - healthy} of ${sitesWord(total)}`);
    await expect(marks).toHaveCount(total - healthy);
    // Counts ignore the card's own selection: the Healthy row still shows its own number of sites.
    await expect(row(page, 'status', 'healthy').locator('[data-count]')).toHaveText(String(healthy));

    // A dataset and a status that no site shares: a zero-count row is disabled, a selected one is not.
    const datasets = [...new Set(SITES.map((site) => site.dataset_id))];
    const statuses = ['degraded', 'restored_early', 'restored_mid', 'healthy', 'unknown'] as const;
    let pair: { dataset: string; status: (typeof statuses)[number] } | undefined;
    for (const dataset of datasets) {
      const missing = statuses.find((status) => !SITES.some((site) => site.dataset_id === dataset && site.status === status));
      if (missing !== undefined) {
        pair = { dataset, status: missing };
        break;
      }
    }
    if (pair === undefined) throw new Error('every dataset has every status: no empty combination to test');

    await page.goto(`/explore/?dataset=${pair.dataset}&${SITES_LEVEL}`, { waitUntil: 'load' });
    await expect(row(page, 'status', pair.status)).toBeDisabled();
    await expect(row(page, 'status', pair.status).locator('[data-count]')).toHaveText('0');

    await page.goto(`/explore/?dataset=${pair.dataset}&status=${pair.status}&${SITES_LEVEL}`, { waitUntil: 'load' });
    await expect(countLine).toHaveText(`0 of ${sitesWord(total)}`);
    await expect(marks).toHaveCount(0);
    // The selected zero-count row stays enabled so the filter can be undone; the rail shows zero, not blanks.
    await expect(row(page, 'status', pair.status)).toBeEnabled();
    await expect(row(page, 'status', pair.status).locator('[data-count]')).toHaveText('0');
    await expect(page.locator('[data-showing-line]')).toHaveText(`Showing 0 of ${sitesWord(total)}`);
    await expect(page.locator('[data-facet="dataset"] [data-selected-count]')).toHaveText('1 selected');

    const atlas = page.getByRole('region', { name: 'Atlas' });
    await expect(atlas.getByText('No sites match.')).toBeVisible();
    await expect(atlas.getByText('Clear the filters to see all sites.')).toBeVisible();
    // The basemap stays under the message.
    await expect(atlas.locator('canvas.maplibregl-canvas')).toBeVisible();

    await atlas.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => searchParam(page, 'status')).toBeNull();
    expect(searchParam(page, 'dataset')).toBeNull();
    await expect(countLine).toHaveText(sitesWord(total));
    await expect(marks).toHaveCount(total);
  });

  test('filters: the Evidence card counts both roles and recordings, computed from the contract', async ({ page }) => {
    await openExplore(page);

    const manifest = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8'),
    ) as { excerpts: { site_id: string }[] };
    const recorded = new Set(manifest.excerpts.map((excerpt) => excerpt.site_id));
    const expected = {
      acoustic_reference: SITES.filter((site) => site.reference_role === 'acoustic_reference').length,
      location_only: SITES.filter((site) => site.reference_role === 'location_only').length,
      has_recording: SITES.filter((site) => recorded.has(site.site_id)).length,
      no_recording: SITES.filter((site) => !recorded.has(site.site_id)).length,
    };
    expect(expected.location_only).toBeGreaterThan(0);

    // Dataset and Evidence start collapsed; Status and Place start expanded.
    const evidence = page.locator('[data-facet="evidence"]');
    await expect(page.locator('[data-facet="status"]').getByRole('button').first()).toHaveAttribute('aria-expanded', 'true');
    await expect(evidence.getByRole('button').first()).toHaveAttribute('aria-expanded', 'false');
    await evidence.getByRole('button').first().click();
    await expect(evidence.getByRole('button').first()).toHaveAttribute('aria-expanded', 'true');

    for (const [value, count] of Object.entries(expected)) {
      await expect(row(page, 'evidence', value).locator('[data-count]')).toHaveText(String(count));
    }
    // The location-only row carries the dashed mark (ATLAS-04).
    await expect(row(page, 'evidence', 'location_only').locator('circle[stroke-dasharray]')).toHaveCount(1);

    // Two groups of the card combine with AND: an acoustic reference that has a recording.
    await row(page, 'evidence', 'acoustic_reference').click();
    await row(page, 'evidence', 'has_recording').click();
    const both = SITES.filter((site) => site.reference_role === 'acoustic_reference' && recorded.has(site.site_id)).length;
    await expect(page.locator('[data-count-line]')).toHaveText(`${both} of ${sitesWord(SITES.length)}`);
    await expect.poll(() => searchParam(page, 'evidence')).toBe('acoustic_reference,has_recording');
  });
});

/** The places of the contract: region, the label the hexagon carries, and how many sites each holds. */
function placesOf(): { region: string; label: string; slug: string; count: number }[] {
  const places = new Map<string, { region: string; label: string; slug: string; count: number }>();
  for (const site of SITES) {
    const slug = site.region.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
    const place = places.get(slug);
    if (place === undefined) places.set(slug, { region: site.region, label: site.location_label, slug, count: 1 });
    else place.count += 1;
  }
  return [...places.values()];
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/** The spread-apart caption (UI-SPEC "Overlap offsets"), pinned here as the contract the Atlas must print. */
const OFFSET_CAPTION_TEXT = 'Marks close together are spread apart; a line points to each true position.';
const HEXAGON_SPACING = MARK_SPACING.hexagon;
const SITE_SPACING = MARK_SPACING.fine;

/** Wait until the map has stopped moving (a camera fly is over and its moveend has fired). */
async function waitForIdle(page: Page): Promise<void> {
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __exploreMap?: { isMoving(): boolean } }).__exploreMap?.isMoving() === false))
    .toBe(true);
}

function closestPair(points: readonly { x: number; y: number }[]): number {
  let best = Infinity;
  for (let i = 0; i < points.length; i += 1) {
    for (let j = i + 1; j < points.length; j += 1) best = Math.min(best, Math.hypot(points[i]!.x - points[j]!.x, points[i]!.y - points[j]!.y));
  }
  return best;
}

test.describe('explore semantic zoom', () => {
  test('semantic zoom: hexagons, cluster selection, sites', async ({ page }) => {
    await openExplore(page);
    await requireWebGL2(page);

    // The default camera fits every site: the world level, one hexagon per place, no site marks.
    const places = placesOf();
    expect((await exploreMapState(page)).zoom).toBeLessThan(WORLD_MAX_ZOOM);
    await expect(page.locator('[data-mark-layer] button[data-cluster]')).toHaveCount(places.length);
    await expect(page.locator('[data-site-id]')).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Clusters on the map' })).toBeVisible();
    // Each hexagon carries its place's filtered count, computed from the contract.
    for (const place of places) {
      await expect(page.locator(`[data-cluster="${place.slug}"] [data-cluster-count]`)).toHaveText(String(place.count));
    }

    // Clicking a hexagon selects the cluster (not a site) and flies into its sites.
    const society = places.find((place) => place.region === 'Society Islands');
    if (society === undefined) throw new Error('the contract has no Society Islands place');
    const before = await historyLength(page);
    await page.getByRole('button', { name: new RegExp(`^${escapeRegExp(society.label)},`) }).click();
    await expect.poll(() => searchParam(page, 'cluster')).toBe(society.slug);
    expect(searchParam(page, 'site')).toBeNull();
    // A cluster selection is one history entry (push).
    expect(await historyLength(page)).toBe(before + 1);
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThanOrEqual(CLUSTER_MAX_ZOOM);
    await expect(page.locator('[data-site-id]').first()).toBeVisible();
    await expect(page.locator('[data-cluster]')).toHaveCount(0);
    await expect(page.getByRole('group', { name: 'Sites on the map' })).toBeVisible();
    // The cluster announcement reads the filtered count of its sites.
    await expect(page.getByRole('status').filter({ hasText: 'Selected cluster' })).toHaveText(
      `Selected cluster ${society.label}, ${sitesWord(society.count)}.`,
    );
  });

  test('semantic zoom: colliding hexagons and dense sites are spread apart with leader lines', async ({ page }) => {
    await openExplore(page);
    await requireWebGL2(page);
    const places = placesOf();
    const caption = page.locator('[data-offset-caption]');

    // At the default fit Florida Keys and the Caribbean Coast collide: the hexagons are spread apart, a
    // leader line points to each true position, and the caption says so.
    await expect(page.locator('[data-mark-layer] [data-leader]').first()).toBeAttached();
    await expect(caption).toHaveText(OFFSET_CAPTION_TEXT);
    const hexagons = await page.locator('[data-mark-layer] button[data-cluster]').all();
    expect(hexagons).toHaveLength(places.length);
    const centres: { x: number; y: number }[] = [];
    for (const hexagon of hexagons) {
      const box = await hexagon.boundingBox();
      if (box === null) throw new Error('a hexagon has no bounding box');
      centres.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    expect(closestPair(centres)).toBeGreaterThanOrEqual(HEXAGON_SPACING - 1);

    // Florida Keys is reachable (it was under the Caribbean hexagon before offsets).
    const florida = places.find((place) => place.region === 'Florida Keys');
    if (florida === undefined) throw new Error('the contract has no Florida Keys place');
    await page.getByRole('button', { name: new RegExp(`^${escapeRegExp(florida.label)},`) }).click();
    await expect.poll(() => searchParam(page, 'cluster')).toBe(florida.slug);
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThanOrEqual(CLUSTER_MAX_ZOOM);
    await expect(page.locator('[data-site-id]').first()).toBeVisible();
  });

  test('semantic zoom: the 21 South Sulawesi sites are a spread-apart ring with leader lines', async ({ page }) => {
    await openExplore(page);
    await requireWebGL2(page);
    const sulawesi = placesOf().find((place) => place.region === 'South Sulawesi');
    if (sulawesi === undefined) throw new Error('the contract has no South Sulawesi place');
    expect(sulawesi.count).toBeGreaterThan(1);
    const members = SITES.filter((site) => site.region === 'South Sulawesi');

    await page.getByRole('button', { name: new RegExp(`^${escapeRegExp(sulawesi.label)},`) }).click();
    await expect.poll(() => searchParam(page, 'cluster')).toBe(sulawesi.slug);
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThanOrEqual(CLUSTER_MAX_ZOOM);

    // After the fit has finished (offsets are resolved on moveend, so mid-flight positions are transient):
    // leader lines, the caption, and every site of the place a separate mark.
    await waitForIdle(page);
    await expect.poll(() => page.locator('[data-mark-layer] [data-leader]').count()).toBeGreaterThan(0);
    await expect(page.locator('[data-offset-caption]')).toHaveText(OFFSET_CAPTION_TEXT);
    const centres: { x: number; y: number }[] = [];
    for (const site of members) {
      const box = await page.locator(`[data-site-id="${site.site_id}"]`).boundingBox();
      if (box === null) throw new Error(`${site.site_id} has no bounding box`);
      centres.push({ x: box.x + box.width / 2, y: box.y + box.height / 2 });
    }
    expect(centres).toHaveLength(members.length);
    expect(closestPair(centres)).toBeGreaterThanOrEqual(SITE_SPACING - 1);

    // A displaced mark is still one mark: selecting it selects only its own id.
    const target = members[0]!;
    await page.locator(`[data-site-id="${target.site_id}"]`).click();
    await expect.poll(() => searchParam(page, 'site')).toBe(target.site_id);
    await expect(page.locator('[data-site-id][aria-pressed="true"]')).toHaveCount(1);
  });
});

/** `--duration-atlas-fly` as computed on the surface root, in ms (the production CSS minifier writes 600ms as .6s). */
async function flyTokenMs(page: Page): Promise<number | null> {
  const text = await page.evaluate(() => {
    const surface = document.querySelector('[data-surface="instrument"]');
    return surface === null ? null : getComputedStyle(surface).getPropertyValue('--duration-atlas-fly').trim();
  });
  if (text === null) return null;
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(ms|s)$/.exec(text);
  if (match === null) throw new Error(`unreadable duration: "${text}"`);
  return Math.round(Number(match[1]) * (match[2] === 's' ? 1000 : 1));
}

test.describe('explore camera controls', () => {
  test('camera controls: zoom, show all and the place fly-to', async ({ page }) => {
    // Start deep in South Sulawesi so Show all has somewhere to come back from.
    const sulawesi = placesOf().find((place) => place.region === 'South Sulawesi');
    if (sulawesi === undefined) throw new Error('the contract has no South Sulawesi place');
    const member = SITES.find((site) => site.region === 'South Sulawesi')!;
    await openExplore(page, `?lat=${member.latitude}&lng=${member.longitude}&z=10`);
    await requireWebGL2(page);

    // The three buttons are 44 by 44 icon buttons with names.
    for (const name of ['Show all sites', 'Zoom in', 'Zoom out']) {
      const button = page.getByRole('button', { name, exact: true });
      await expect(button).toBeVisible();
      const box = await button.boundingBox();
      expect(box!.width).toBeGreaterThanOrEqual(44);
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }

    // Zoom in and Zoom out move the live camera by about one level.
    const start = (await exploreMapState(page)).zoom;
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeCloseTo(start + 1, 1);
    await page.getByRole('button', { name: 'Zoom out', exact: true }).click();
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeCloseTo(start, 1);

    // Show all sites fits every filtered site: the world level, one hexagon per place.
    await page.getByRole('button', { name: 'Show all sites', exact: true }).click();
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeLessThan(WORLD_MAX_ZOOM);
    await expect(page.locator('[data-mark-layer] button[data-cluster]')).toHaveCount(placesOf().length);

    // A place's "Fly to" button fits its bounds and leaves the selection alone.
    const worldZoom = (await exploreMapState(page)).zoom;
    await page.getByRole('button', { name: `Fly to ${sulawesi.label}`, exact: true }).click();
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThanOrEqual(CLUSTER_MAX_ZOOM);
    expect((await exploreMapState(page)).zoom).toBeGreaterThan(worldZoom);
    expect(searchParam(page, 'cluster')).toBeNull();
    expect(searchParam(page, 'site')).toBeNull();
    await expect.poll(() => searchParam(page, 'lat')).not.toBeNull();
  });

  test('camera controls: Show all centres a single matching site at zoom 7', async ({ page }) => {
    // A site that is the only one of its dataset, place and status: choosing all three leaves exactly one match.
    const same = (a: SiteRow, b: SiteRow) => a.dataset_id === b.dataset_id && a.region === b.region && a.status === b.status;
    const only = SITES.find((site) => SITES.filter((other) => same(site, other)).length === 1);
    test.skip(only === undefined, 'no site is alone in its dataset, place and status');
    if (only === undefined) return;
    await openExplore(page, `?dataset=${only.dataset_id}&place=${placesOf().find((p) => p.region === only.region)!.slug}&status=${only.status}`);
    await requireWebGL2(page);
    await expect(page.locator('[data-count-line]')).toHaveText(`1 of ${sitesWord(SITES.length)}`);
    await page.getByRole('button', { name: 'Show all sites', exact: true }).click();
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeCloseTo(SITE_FLY_ZOOM, 1);
    const centre = await exploreMapState(page);
    expect(Math.abs(centre.lat - only.latitude)).toBeLessThan(0.01);
    expect(Math.abs(centre.lng - only.longitude)).toBeLessThan(0.01);
  });

  test('camera controls: reduced motion jumps instead of flying', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openExplore(page);
    await requireWebGL2(page);
    expect(await flyTokenMs(page)).toBe(0);
    const start = (await exploreMapState(page)).zoom;
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    // A jump is synchronous: the very next read already shows the new zoom, no animation to wait for.
    await expect.poll(async () => (await exploreMapState(page)).zoom, { timeout: 500 }).toBeCloseTo(start + 1, 5);
  });

  test('camera controls: the fly token is 600ms without reduced motion', async ({ page }) => {
    await openExplore(page);
    expect(await flyTokenMs(page)).toBe(600);
  });

  test('tiles failed: one line under the header, the marks stay', async ({ page }) => {
    await openExplore(page, `?lat=0&lng=0&z=${CLUSTER_MAX_ZOOM}`);
    await requireWebGL2(page);
    const marks = page.locator('[data-mark-layer] button[data-mark]');
    await expect(marks).toHaveCount(SITES.length);
    await expect(page.locator('[data-tiles-failed]')).toHaveCount(0);
    // Later routes win: from here on every tile request is aborted, and zooming asks for new tiles.
    await stubOsmTiles(page, 'abort');
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(page.locator('[data-tiles-failed]')).toHaveText('Map tiles could not be loaded. Sites are still shown.');
    await expect(marks).toHaveCount(SITES.length);
    // Not the fatal notice: the map itself is still there.
    await expect(page.getByText('This browser cannot draw the map.')).toHaveCount(0);
  });
});

// ---- the sound-space lens (06-09) -------------------------------------------------------------------

interface ManifestFile {
  artifacts: { projection: { explained_variance_ratio: number[] }; embeddings: { dim: number } };
}
// The contract manifest the default pointer fixture serves (contract v1): tests -> dashboard-next -> repo root.
const MANIFEST = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'contract', 'v1.json'), 'utf8'),
) as ManifestFile;
const RATIOS = MANIFEST.artifacts.projection.explained_variance_ratio;
/** The percentage in the method line: the exact sum rounded, never the sum of the rounded parts. */
const VARIANCE_PERCENT = Math.round((RATIOS[0]! + RATIOS[1]!) * 100);

/** An acoustic reference site far from its neighbours: it has a position in the sound lens, so its mark is a control there. */
const ACOUSTIC = isolatedSite(SITES.filter((site) => site.reference_role === 'acoustic_reference'));

test.describe('explore sound-space lens', () => {
  test('lens: morph to sound and back keeps the selection ring', async ({ page }) => {
    await openExplore(page, `?lat=${ACOUSTIC.latitude}&lng=${ACOUSTIC.longitude}&z=12`);
    await requireWebGL2(page);

    const mark = page.getByRole('button', { name: new RegExp(`^${ACOUSTIC.site_id},`) });
    await mark.click();
    await expect.poll(() => siteParam(page)).toBe(ACOUSTIC.site_id);
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);

    const before = { lat: searchParam(page, 'lat'), lng: searchParam(page, 'lng'), z: searchParam(page, 'z') };
    expect(before.lat).not.toBeNull();
    const historyBefore = await historyLength(page);

    await page.getByRole('radio', { name: 'By sound', exact: true }).click();
    // The URL changes first, with one history entry.
    await expect.poll(() => searchParam(page, 'lens')).toBe('sound');
    expect(await historyLength(page)).toBe(historyBefore + 1);
    // The ring is on the selected mark right after the press, mid-glide, and after it.
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);
    await expect(page.locator('[data-mark-layer]')).not.toHaveAttribute('data-morphing', '', { timeout: 5000 });
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);
    expect(siteParam(page)).toBe(ACOUSTIC.site_id);

    // The method line quotes the manifest: the rounded exact sum of the two components and the embedding dimension.
    const methodLine = page.locator('[data-method-line]');
    await expect(methodLine).toContainText(`Position = PCA of SurfPerch embeddings, ${VARIANCE_PERCENT}% of variance`);
    await expect(methodLine).toContainText(`computed from all ${MANIFEST.artifacts.embeddings.dim} dimensions`);
    await expect(methodLine.getByRole('link', { name: 'Methods and limits' })).toHaveAttribute('href', /\/about/);

    // Back to the map: the lens key leaves the URL and the camera is the one from before the switch.
    await page.getByRole('radio', { name: 'By place', exact: true }).click();
    await expect.poll(() => searchParam(page, 'lens')).toBeNull();
    await expect(page.locator('[data-mark-layer]')).not.toHaveAttribute('data-morphing', '', { timeout: 5000 });
    expect({ lat: searchParam(page, 'lat'), lng: searchParam(page, 'lng'), z: searchParam(page, 'z') }).toEqual(before);
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);
  });

  test('lens: tray and states', async ({ page }) => {
    await openExplore(page, '?lens=sound');
    await requireWebGL2(page);
    const locationOnly = SITES.filter((site) => site.reference_role === 'location_only').sort((a, b) =>
      a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0,
    );
    const placed = SITES.length - locationOnly.length;
    expect(locationOnly.length).toBeGreaterThan(0);

    // The heading's count is the number of location-only sites in the (here unfiltered) set; rows are ordered by site id.
    await expect(page.locator('[data-tray-heading]')).toHaveText(`No acoustic position: ${sitesWord(locationOnly.length)}`);
    await expect(page.locator('[data-tray]')).toContainText('These sites have no embedding, so they cannot be placed by sound.');
    const rows = page.locator('[data-tray-row]');
    await expect(rows).toHaveCount(locationOnly.length);
    expect(await rows.evaluateAll((elements) => elements.map((element) => element.getAttribute('data-tray-row')))).toEqual(
      locationOnly.map((site) => site.site_id),
    );
    // Every row is at least 44 px high and a button.
    for (const box of await Promise.all((await rows.all()).map((row) => row.boundingBox()))) expect(box!.height).toBeGreaterThanOrEqual(44);

    // The floating marks of those sites are not controls: aria-hidden, tabindex -1, so each site has one focusable control (its row).
    const floating = page.locator('[data-mark-layer] button[data-location-only]');
    await expect(floating).toHaveCount(locationOnly.length);
    for (const mark of await floating.all()) {
      await expect(mark).toHaveAttribute('aria-hidden', 'true');
      await expect(mark).toHaveAttribute('tabindex', '-1');
    }
    // The marks that are controls are the placed sites only.
    await expect(page.locator('[data-mark-layer] button[data-mark]:not([aria-hidden])')).toHaveCount(placed);
    // A location-only site's mark lies over its tray row's mark cell (it glided there), and nowhere on the plot.
    const first = locationOnly[0]!;
    const cell = await page.locator(`[data-tray-mark="${first.site_id}"]`).boundingBox();
    const glyph = await page.locator(`[data-mark-layer] [data-site-id="${first.site_id}"]`).boundingBox();
    expect(Math.abs(cell!.x + cell!.width / 2 - (glyph!.x + glyph!.width / 2))).toBeLessThan(2);
    expect(Math.abs(cell!.y + cell!.height / 2 - (glyph!.y + glyph!.height / 2))).toBeLessThan(2);

    // The map-only controls are absent, not disabled.
    for (const name of ['Show all sites', 'Zoom in', 'Zoom out']) await expect(page.getByRole('button', { name, exact: true })).toHaveCount(0);
    await expect(page.locator('[data-fly-to]')).toHaveCount(0);

    // A tray row selects its site: the URL, the row and the Inspector change together.
    await rows.first().click();
    await expect.poll(() => siteParam(page)).toBe(first.site_id);
    await expect(rows.first()).toHaveAttribute('aria-pressed', 'true');
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText(first.site_id);

    // Rows follow the filters: a status that no location-only site has leaves the tray empty.
    const withoutLocationOnly = ['degraded', 'restored_early', 'restored_mid', 'healthy', 'unknown'].find(
      (status) => SITES.some((site) => site.status === status) && !locationOnly.some((site) => site.status === status),
    );
    expect(withoutLocationOnly).toBeDefined();
    await page.goto(`/explore/?lens=sound&status=${withoutLocationOnly}`);
    await expect(page.locator('[data-tray-heading]')).toHaveText('No acoustic position: 0 sites');
    await expect(page.locator('[data-tray]')).toContainText('Every site shown has an acoustic position.');
    await expect(rows).toHaveCount(0);

    // Filters that match nothing: the zero lines and axis titles stay and the plot says so.
    await page.goto('/explore/?lens=sound&status=healthy&evidence=location_only');
    await expect(page.getByText('No sites match.')).toBeVisible();
    await expect(page.getByText('Clear the filters to see all sites.')).toBeVisible();
    await expect(page.locator('[data-zero-line]')).toHaveCount(2);
    await expect(page.locator('[data-axis-title]')).toHaveCount(2);
  });

  test('lens: the switch is announced, the camera is fixed, and the cluster is ringed', async ({ page }) => {
    await openExplore(page, `?lat=${ACOUSTIC.latitude}&lng=${ACOUSTIC.longitude}&z=12`);
    await requireWebGL2(page);
    const placed = SITES.filter((site) => site.reference_role === 'acoustic_reference').length;
    const unplaced = SITES.length - placed;
    await page.getByRole('radio', { name: 'By sound', exact: true }).click();
    await expect(page.locator('[role="status"]', { hasText: 'Sound layout.' })).toHaveText(
      `Sound layout. ${sitesWord(placed)} placed by sound, ${unplaced} without an acoustic position.`,
    );
    await expect(page.locator('[data-mark-layer]')).not.toHaveAttribute('data-morphing', '', { timeout: 5000 });

    // The frame is fixed: a wheel over the plot does not move the camera or write the URL.
    const camera = await exploreMapState(page);
    const url = page.url();
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, -600);
    await page.waitForTimeout(300);
    expect(await exploreMapState(page)).toEqual(camera);
    expect(page.url()).toBe(url);

    // A selected cluster rings its member marks (2 px ink, 28 px) and leaves the others alone.
    const place = placesOf().find((candidate) => candidate.region === ACOUSTIC.region)!;
    await page.goto(`/explore/?lens=sound&cluster=${place.slug}`);
    const members = SITES.filter((site) => site.region === ACOUSTIC.region && site.reference_role === 'acoustic_reference');
    await expect(page.locator('[data-mark-layer] [data-cluster-ring]')).toHaveCount(members.length);
    for (const ring of await page.locator('[data-mark-layer] [data-cluster-ring]').all()) {
      const box = await ring.boundingBox();
      expect(Math.round(box!.width)).toBe(28);
    }

    await page.getByRole('radio', { name: 'By place', exact: true }).click();
    await expect(page.locator('[role="status"]', { hasText: 'Place layout.' })).toHaveText('Place layout.');
    await expect(page.getByRole('button', { name: 'Zoom in', exact: true })).toBeVisible();
  });

  test('lens: reduced motion switches at once, focus stays on the toggle and nothing animates', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await openExplore(page, `?lat=${ACOUSTIC.latitude}&lng=${ACOUSTIC.longitude}&z=12`);
    await requireWebGL2(page);
    expect(await morphTokenMs(page)).toBe(0);
    const mark = page.getByRole('button', { name: new RegExp(`^${ACOUSTIC.site_id},`) });
    await mark.click();
    const toggle = page.getByRole('radio', { name: 'By sound', exact: true });
    await toggle.click();
    // Within this tick: the layer was never marked as morphing, no transition or animation is running, the ring stayed.
    await expect(page.locator('[data-mark-layer]')).not.toHaveAttribute('data-morphing', '');
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await expect(toggle).toBeFocused();
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);
    await expect(page.locator('[data-sound-plot]')).toBeVisible();
    await page.getByRole('radio', { name: 'By place', exact: true }).click();
    await expect(page.locator('[data-sound-plot]')).toHaveCount(0);
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);
  });

  test('lens: the morph token is 700ms without reduced motion', async ({ page }) => {
    await openExplore(page);
    expect(await morphTokenMs(page)).toBe(700);
  });
});

// ---- the Table view (06-11) ------------------------------------------------

const RECORDED_IDS = new Set(
  (
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
      excerpts: { site_id: string }[];
    }
  ).excerpts.map((excerpt) => excerpt.site_id),
);

function tableRow(page: Page, siteId: string) {
  return page.locator(`[data-site-row="${siteId}"]`);
}

/**
 * Open /explore on the map and press "Table". openExplore waits for the map instance, which a page that is
 * opened on `?view=table` never builds, so the Table view is always reached the way a visitor reaches it.
 */
async function openTable(page: Page, query = ''): Promise<void> {
  await openExplore(page, query);
  await page.getByRole('radio', { name: 'Table', exact: true }).click();
  await expect.poll(() => searchParam(page, 'view')).toBe('table');
  await expect(page.getByRole('region', { name: 'Site table' })).toBeVisible();
}

test.describe('explore table view', () => {
  test('table: rows select the same site as the map', async ({ page }) => {
    // Healthy sites only, at the sites level: the table must show exactly the sites the map would.
    await openExplore(page, `?status=healthy&${SITES_LEVEL}`);
    await requireWebGL2(page);

    const healthy = SITES.filter((site) => site.status === 'healthy');
    const target = healthy.find((site) => RECORDED_IDS.has(site.site_id)) ?? healthy[0]!;
    expect(healthy.length).toBeGreaterThan(1);

    const before = await historyLength(page);
    await page.getByRole('radio', { name: 'Table', exact: true }).click();
    await expect.poll(() => searchParam(page, 'view')).toBe('table');
    expect(await historyLength(page)).toBe(before + 1);

    // The Layout lens toggle is removed in the Table view; the View toggle stays.
    await expect(page.getByRole('radio', { name: 'By place', exact: true })).toHaveCount(0);
    await expect(page.getByRole('radio', { name: 'Map', exact: true })).toBeVisible();

    const table = page.getByRole('region', { name: 'Site table' });
    await expect(table).toBeVisible();
    await expect(table.locator('[data-site-row]')).toHaveCount(healthy.length);
    await expect(table).toContainText(`Showing ${healthy.length} of ${SITES.length} sites`);

    const row = tableRow(page, target.site_id);
    await row.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => siteParam(page)).toBe(target.site_id);
    // Selecting from the table navigates nowhere.
    expect(searchParam(page, 'view')).toBe('table');
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector).toContainText(target.site_id);

    // Back on the Map the same site's mark is the selected one.
    await page.getByRole('radio', { name: 'Map', exact: true }).click();
    await expect.poll(() => searchParam(page, 'view')).toBeNull();
    const mark = page.getByRole('button', { name: new RegExp(`^${target.site_id},`) });
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);
  });

  test('selection sync: map, table and nearest list update the ring, Inspector and URL together', async ({ page }) => {
    const consoleErrors: string[] = [];
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));

    const first = ACOUSTIC;
    const second = SITES.filter((site) => site.reference_role === 'acoustic_reference').find((site) => site.site_id !== first.site_id)!;
    await openExplore(page, `?lat=${first.latitude}&lng=${first.longitude}&z=12`);
    await requireWebGL2(page);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const markFor = (id: string) => page.getByRole('button', { name: new RegExp(`^${id},`) });

    // 1. From the map: ring, Inspector and URL.
    await markFor(first.site_id).click();
    await expect.poll(() => siteParam(page)).toBe(first.site_id);
    await expect(markFor(first.site_id).locator('[data-selected-ring]')).toHaveCount(1);
    await expect(inspector).toContainText(first.site_id);

    // 2. From the table (the map unmounts and mounts again; this is the A3 swap over a live canvas).
    await page.getByRole('radio', { name: 'Table', exact: true }).click();
    await expect.poll(() => searchParam(page, 'view')).toBe('table');
    // The selection is on its row already.
    await expect(tableRow(page, first.site_id)).toHaveAttribute('data-selected', 'true');
    await tableRow(page, second.site_id).click();
    await expect.poll(() => siteParam(page)).toBe(second.site_id);
    await expect(inspector).toContainText(second.site_id);
    await expect(tableRow(page, second.site_id)).toHaveAttribute('data-selected', 'true');
    await expect(tableRow(page, first.site_id)).not.toHaveAttribute('data-selected', 'true');

    await page.getByRole('radio', { name: 'Map', exact: true }).click();
    await expect.poll(() => searchParam(page, 'view')).toBeNull();
    await expect(markFor(second.site_id)).toHaveAttribute('aria-pressed', 'true');
    await expect(markFor(second.site_id).locator('[data-selected-ring]')).toHaveCount(1);
    await expect(markFor(first.site_id)).toHaveAttribute('aria-pressed', 'false');

    // 3. From the Inspector's nearest list.
    const nearest = inspector.getByTestId('nearest-list').getByRole('button').first();
    await expect(nearest).toBeVisible();
    const nearestId = await nearest.getAttribute('data-site-id');
    expect(nearestId).not.toBeNull();
    expect(nearestId).not.toBe(second.site_id);
    await nearest.click();
    await expect.poll(() => siteParam(page)).toBe(nearestId);
    await expect(inspector).toContainText(nearestId!);
    await expect(markFor(nearestId!)).toHaveAttribute('aria-pressed', 'true');
    await expect(markFor(nearestId!).locator('[data-selected-ring]')).toHaveCount(1);

    // The map and table swaps raised no console or page error (assumption A3).
    expect(pageErrors).toEqual([]);
    expect(consoleErrors.filter((text) => !/client-error|favicon/i.test(text))).toEqual([]);
  });

  test('table: sort in the URL', async ({ page }) => {
    await openTable(page);
    const before = await historyLength(page);
    const names = new Map(SITES.map((site) => [site.site_id, site.dataset_name]));
    const order = async () => page.locator('[data-site-row]').evaluateAll((rows) => rows.map((row) => row.getAttribute('data-site-row')!));

    // The default is site ascending and is not written.
    expect(searchParam(page, 'sort')).toBeNull();
    const initial = await order();
    expect(initial).toEqual([...initial].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));

    await page.getByRole('columnheader', { name: 'Dataset' }).click();
    await expect.poll(() => searchParam(page, 'sort')).toBe('dataset:asc');
    // A sort is a history replace.
    expect(await historyLength(page)).toBe(before);
    const sorted = await order();
    const byDataset = (a: string, b: string) => names.get(a)!.localeCompare(names.get(b)!, 'en', { numeric: true });
    for (let index = 1; index < sorted.length; index += 1) {
      expect(byDataset(sorted[index - 1]!, sorted[index]!), `${sorted[index - 1]} before ${sorted[index]}`).toBeLessThanOrEqual(0);
    }
    expect(sorted).not.toEqual(initial);

    // Reload: the same order, from the URL alone.
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('[data-site-row]')).toHaveCount(SITES.length);
    expect(searchParam(page, 'sort')).toBe('dataset:asc');
    expect(await order()).toEqual(sorted);

    // Descending, then back to the default (which leaves the URL).
    await page.getByRole('columnheader', { name: 'Dataset' }).click();
    await expect.poll(() => searchParam(page, 'sort')).toBe('dataset:desc');
    await page.getByRole('columnheader', { name: 'Site' }).click();
    await expect.poll(() => searchParam(page, 'sort')).toBeNull();
    expect(await order()).toEqual(initial);
  });

  test('table: columns, evidence and recording are computed from the data', async ({ page }) => {
    await openTable(page);
    const table = page.getByRole('region', { name: 'Site table' });
    await expect(table.getByRole('columnheader')).toHaveText(['Site', 'Status', 'Place', 'Dataset', 'Evidence', 'Recording', 'Licence']);
    await expect(table).toContainText(`${SITES.length} sites`);

    const locationOnly = SITES.filter((site) => site.reference_role === 'location_only');
    const recorded = SITES.filter((site) => RECORDED_IDS.has(site.site_id));
    const cells = (index: number) => table.locator(`[data-site-row] [role="gridcell"]:nth-child(${index})`);
    await expect(cells(5).filter({ hasText: /^Location only$/ })).toHaveCount(locationOnly.length);
    await expect(cells(5).filter({ hasText: /^Acoustic reference$/ })).toHaveCount(SITES.length - locationOnly.length);
    await expect(cells(6).filter({ hasText: /^Yes$/ })).toHaveCount(recorded.length);
    await expect(cells(6).filter({ hasText: /^No$/ })).toHaveCount(SITES.length - recorded.length);
    // A location-only site carries the dashed mark in its Status cell.
    await expect(table.locator('[data-dashed-mark]')).toHaveCount(locationOnly.length);
  });

  test('table: the empty state uses the site wording and clears the filters', async ({ page }) => {
    // Every status excluded: no site passes.
    await openTable(page, '?status=degraded,restored_early,restored_mid,healthy,unknown&status_x=1');
    await expect(page.getByText('No sites match.')).toBeVisible();
    await expect(page.getByText('Clear the filters to see all sites.')).toBeVisible();
    await expect(page.getByText('No rows match.')).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear filters', exact: true }).first().click();
    await expect(page.locator('[data-site-row]')).toHaveCount(SITES.length);
  });

  test('table: hovering a row sets the shared hover, and leaving gives it back', async ({ page }) => {
    await openTable(page);
    const target = tableRow(page, SITES[0]!.site_id);
    await target.hover();
    await expect(target).toHaveAttribute('data-site-hovered', '');
    await page.mouse.move(2, 2);
    await expect(page.locator('[data-site-hovered]')).toHaveCount(0);
  });

  test('table: without WebGL the map says so and Show table opens the same sites', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function patched(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl2' || type === 'webgl') return null;
        return (original as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await openExplore(page);
    const notice = page.locator('[data-map-unavailable]');
    await expect(notice).toContainText('This browser cannot draw the map.');
    await expect(notice).toContainText('The table has the same sites.');
    await notice.getByRole('button', { name: 'Show table', exact: true }).click();
    await expect.poll(() => searchParam(page, 'view')).toBe('table');
    await expect(page.locator('[data-site-row]')).toHaveCount(SITES.length);
  });
});

/** `--duration-atlas-morph` as computed on the surface root, in ms (the production CSS minifier writes 700ms as .7s). */
async function morphTokenMs(page: Page): Promise<number> {
  const text = await page.evaluate(() => {
    const surface = document.querySelector('[data-surface="instrument"]');
    return surface === null ? '' : getComputedStyle(surface).getPropertyValue('--duration-atlas-morph').trim();
  });
  const match = /^([+-]?(?:\d+\.?\d*|\.\d+))(ms|s)$/.exec(text);
  if (match === null) throw new Error(`unreadable duration: "${text}"`);
  return Math.round(Number(match[1]) * (match[2] === 's' ? 1000 : 1));
}
