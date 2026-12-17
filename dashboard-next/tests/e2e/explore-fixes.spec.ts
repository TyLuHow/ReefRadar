import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { TRANSPARENT_PNG, exploreMapState, hasWebGL2, openExplore, searchParam, stubOsmTiles } from './support/explore';
import { CLUSTER_MAX_ZOOM, SITE_FLY_ZOOM } from '../../src/features/explore/geometry';
import { clusterSlug } from '../../src/features/explore/ids';

/**
 * Regressions from the Phase 6 verification and code review (quick task 261216-r61) that need a real map, real audio
 * or real layout. Ids and places are read from the contract and the audio manifest, never typed here.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  region: string;
  status: string;
  latitude: number;
  longitude: number;
  reference_role: 'acoustic_reference' | 'location_only';
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as { sites: SiteRow[] }
).sites;
const RECORDED = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
    excerpts: { site_id: string }[];
  }
).excerpts.map((excerpt) => excerpt.site_id);
/** A place and a status that exactly one site has. */
const ONLY = SITES.find((site) => SITES.filter((other) => other.region === site.region && other.status === site.status).length === 1)!;

async function requireWebGL2(page: Page) {
  const available = await hasWebGL2(page);
  if (process.env.CI) expect(available, 'CI image must provide WebGL2 (software GL)').toBe(true);
  else test.skip(!available, 'No WebGL2 in this browser: the real-render branch cannot run here.');
}

test.describe('map', () => {
  test('a filter that leaves one site opens centred on it at the site zoom', async ({ page }) => {
    await openExplore(page, `?place=${clusterSlug(ONLY.region)}&status=${ONLY.status}`);
    await requireWebGL2(page);
    await expect(page.locator('[data-mark-layer] button[data-site-id]')).toHaveCount(1);
    const opened = await exploreMapState(page);
    expect(opened.zoom).toBeCloseTo(SITE_FLY_ZOOM, 1);
    expect(opened.lat).toBeCloseTo(ONLY.latitude, 1);
    expect(opened.lng).toBeCloseTo(ONLY.longitude, 1);
  });

  test('the tiles line goes away once tiles load again', async ({ page }) => {
    await openExplore(page, `?lat=0&lng=0&z=${CLUSTER_MAX_ZOOM}`);
    await requireWebGL2(page);
    await stubOsmTiles(page, 'abort');
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    const line = page.locator('[data-tiles-failed]');
    await expect(line).toBeVisible();
    await stubOsmTiles(page, 'png');
    await page.getByRole('button', { name: 'Zoom in', exact: true }).click();
    await expect(line).toHaveCount(0);
  });

  test('Enter on a hexagon moves focus to the first site of that place, and Escape still clears', async ({ page }) => {
    await openExplore(page);
    await requireWebGL2(page);
    const hexagon = page.locator('[data-mark-layer] button[data-cluster]').first();
    const slug = (await hexagon.getAttribute('data-cluster'))!;
    const first = SITES.filter((site) => clusterSlug(site.region) === slug).map((site) => site.site_id).sort()[0]!;
    await hexagon.focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(`[data-mark-layer] button[data-site-id="${first}"]`)).toBeFocused();
    await expect.poll(() => searchParam(page, 'cluster')).toBe(slug);
    // The focus did not pull the camera off the cluster it was flying to.
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThan(SITE_FLY_ZOOM);
    await page.keyboard.press('Escape');
    await expect.poll(() => searchParam(page, 'cluster')).toBeNull();
  });

  test('without WebGL the sound lens still plots the sites and selects them', async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function patched(this: HTMLCanvasElement, type: string, ...rest: unknown[]) {
        if (type === 'webgl2' || type === 'webgl') return null;
        return (original as (this: HTMLCanvasElement, type: string, ...rest: unknown[]) => unknown).call(this, type, ...rest);
      } as typeof original;
    });
    await openExplore(page);
    await expect(page.locator('[data-map-unavailable]')).toBeVisible();
    await page.getByRole('radio', { name: 'By sound', exact: true }).click();
    await expect(page.locator('[data-map-unavailable]')).toHaveCount(0);
    const placed = SITES.filter((site) => site.reference_role === 'acoustic_reference');
    const marks = page.locator('[data-mark-layer] button[data-site-id]:not([data-floating])');
    await expect(marks).toHaveCount(placed.length);
    // They are spread over the plot, not piled in its corner.
    const xs = await marks.evaluateAll((all) => all.map((mark) => Math.round(mark.getBoundingClientRect().x)));
    expect(new Set(xs).size).toBeGreaterThan(placed.length / 2);
    await marks.first().focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => searchParam(page, 'site')).not.toBeNull();
    await page.getByRole('radio', { name: 'By place', exact: true }).click();
    await expect(page.locator('[data-map-unavailable]')).toBeVisible();
  });
});

test.describe('table', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  test('at 1440 px all seven columns fit and no word is cut', async ({ page }) => {
    await openExplore(page);
    await page.getByRole('radio', { name: 'Table', exact: true }).click();
    const table = page.getByRole('grid', { name: 'Reference sites' });
    await expect(table.locator('[data-site-row]')).toHaveCount(SITES.length);
    const widths = await table.evaluate((element) => ({ table: element.scrollWidth, box: element.parentElement!.clientWidth }));
    expect(widths.table).toBeLessThanOrEqual(widths.box);
    // A word that breaks has more than one line box. Ids and dataset names may wrap, at their own break points only.
    const cut = await table.evaluate((element) => {
      const found: string[] = [];
      const walker = document.createTreeWalker(element.querySelector('tbody')!, NodeFilter.SHOW_TEXT);
      for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
        for (const match of (node.textContent ?? '').matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(node, match.index);
          range.setEnd(node, match.index + match[0].length);
          if (new Set([...range.getClientRects()].map((rect) => Math.round(rect.top))).size > 1) found.push(match[0]);
        }
      }
      return [...new Set(found)];
    });
    expect(cut).toEqual([]);
  });

  test('"Fly to" is offered in the Map view and absent in the Table view', async ({ page }) => {
    await openExplore(page);
    await expect(page.locator('[data-fly-to]').first()).toBeVisible();
    await page.getByRole('radio', { name: 'Table', exact: true }).click();
    await expect(page.locator('[data-site-row]').first()).toBeVisible();
    await expect(page.locator('[data-fly-to]')).toHaveCount(0);
  });
});

test.describe('audio', () => {
  test('opening the compare dialog pauses the Bench, and closing it does not resume', async ({ page }) => {
    const [a, b] = RECORDED;
    await openExplore(page, `?site=${a}&cmp=${a},${b}`);
    const bench = page.getByRole('region', { name: 'Listening bench' });
    await expect(bench.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
    const transport = bench.locator('[data-transport-status]');
    await bench.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(transport).toHaveAttribute('data-transport-status', 'playing');
    await bench.getByRole('button', { name: /^Compare / }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare recordings' });
    await expect(dialog).toBeVisible();
    await expect(transport).toHaveAttribute('data-transport-status', 'idle');
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(transport).toHaveAttribute('data-transport-status', 'idle');
  });
});

test.describe('sound tray', () => {
  // Short enough that the tray (at most 40 percent of the plot) is lower than its placeholder.
  test.use({ viewport: { width: 1024, height: 480 } });

  test('it does not scroll while it holds only the loading placeholder, and scrolls once the sites are in', async ({ page }) => {
    await mockApi(page);
    // Hold every tile, so the map cannot finish loading until the test lets it.
    let release: () => void = () => undefined;
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    await page.route(/tile\.openstreetmap\.org/, async (route) => {
      await released;
      await route.fulfill({ status: 200, contentType: 'image/png', body: TRANSPARENT_PNG });
    });
    await page.goto('/explore/?lens=sound', { waitUntil: 'load' });
    await requireWebGL2(page);

    const tray = page.locator('[data-tray]');
    await expect(tray).toContainText('Loading plot…');
    // The case is real: the placeholder is taller than the tray.
    expect(await tray.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(20);
    const loading = await new AxeBuilder({ page }).withRules(['scrollable-region-focusable']).analyze();
    expect(loading.violations.flatMap((violation) => violation.nodes.map((node) => node.target.join(' ')))).toEqual([]);

    release();
    await expect(tray.locator('[data-tray-heading]')).toBeVisible();
    await expect(tray).toHaveCSS('overflow-y', 'auto');
    expect(await tray.locator('button[tabindex="0"]').count(), 'a scrolling tray has a tab stop').toBe(1);
  });
});
