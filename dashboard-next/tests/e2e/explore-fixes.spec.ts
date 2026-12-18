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

  /** Drag the map, from a spot with no mark, until the URL carries a camera. */
  async function pan(page: Page): Promise<void> {
    const atlas = await page.getByRole('region', { name: 'Atlas' }).boundingBox();
    if (atlas === null) throw new Error('the Atlas has no bounding box');
    const from = { x: atlas.x + 80, y: atlas.y + atlas.height / 2 + 60 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 160, from.y, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => searchParam(page, 'lng')).not.toBeNull();
    // The map glides on after the drag; the URL is written when it stops.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __exploreMap?: { isMoving(): boolean } }).__exploreMap?.isMoving()))
      .toBe(false);
  }

  test('Back after a pan centres the one matching site again', async ({ page }) => {
    await openExplore(page, `?place=${clusterSlug(ONLY.region)}&status=${ONLY.status}`);
    await requireWebGL2(page);
    await page.locator('[data-mark-layer] button[data-site-id]').click();
    await expect.poll(() => searchParam(page, 'site')).not.toBeNull();
    await pan(page);
    expect(Math.abs((await exploreMapState(page)).lng - ONLY.longitude)).toBeGreaterThan(0.2);

    await page.goBack();
    await expect.poll(() => searchParam(page, 'site')).toBeNull();
    await expect.poll(async () => (await exploreMapState(page)).lng).toBeCloseTo(ONLY.longitude, 2);
    const back = await exploreMapState(page);
    expect(back.zoom).toBeCloseTo(SITE_FLY_ZOOM, 1);
    expect(back.lat).toBeCloseTo(ONLY.latitude, 2);
  });

  test('Back to the opening view fits every site again, and writes no camera', async ({ page }) => {
    await openExplore(page);
    await requireWebGL2(page);
    const opened = await exploreMapState(page);
    await page.locator('[data-mark-layer] button[data-cluster]').first().click();
    await expect.poll(() => searchParam(page, 'cluster')).not.toBeNull();
    await expect.poll(() => searchParam(page, 'z')).not.toBeNull();
    expect((await exploreMapState(page)).zoom).toBeGreaterThan(opened.zoom + 1);

    await page.goBack();
    await expect.poll(() => searchParam(page, 'cluster')).toBeNull();
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeCloseTo(opened.zoom, 1);
    expect((await exploreMapState(page)).lng).toBeCloseTo(opened.lng, 1);
    expect(searchParam(page, 'z')).toBeNull();
  });

  for (const size of [
    { width: 1440, height: 900 },
    { width: 1024, height: 768 },
  ]) {
    test(`the offset note covers no mark of a fitted place at ${size.width} px`, async ({ page }) => {
      await page.setViewportSize(size);
      const counts = new Map<string, number>();
      for (const site of SITES) counts.set(site.region, (counts.get(site.region) ?? 0) + 1);
      const [biggest, count] = [...counts.entries()].sort((a, b) => b[1] - a[1])[0]!;
      await openExplore(page);
      await requireWebGL2(page);
      await page.locator(`[data-mark-layer] button[data-cluster="${clusterSlug(biggest)}"]`).click();
      // The camera is written once, on the move's end; the marks are placed on the same event.
      await expect.poll(() => searchParam(page, 'z')).not.toBeNull();
      const marks = page.locator('[data-mark-layer] button[data-site-id]');
      await expect.poll(() => marks.count()).toBeGreaterThanOrEqual(count);
      const note = await page.locator('[data-offset-caption]').boundingBox();
      if (note === null) throw new Error('the offset note is not drawn');
      const covered = await marks.evaluateAll(
        (elements, box) =>
          elements
            .filter((element) => {
              // The drawn symbol, not the button's larger hit area.
              const mark = (element.querySelector('svg') ?? element).getBoundingClientRect();
              return mark.left < box.x + box.width && mark.right > box.x && mark.top < box.y + box.height && mark.bottom > box.y;
            })
            .map((element) => element.getAttribute('data-site-id')),
        note,
      );
      expect(covered).toEqual([]);
    });
  }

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

  test('a mouse click on a hexagon does not pop a label chip over the first site of that place', async ({ page }) => {
    await openExplore(page);
    await requireWebGL2(page);
    const hexagon = page.locator('[data-mark-layer] button[data-cluster]').first();
    const slug = (await hexagon.getAttribute('data-cluster'))!;
    const first = SITES.filter((site) => clusterSlug(site.region) === slug).map((site) => site.site_id).sort()[0]!;
    await hexagon.click();
    // Park the pointer outside the Atlas so no site mark is hovered once the hexagon is gone.
    await page.mouse.move(1, 1);
    await expect.poll(() => searchParam(page, 'cluster')).toBe(slug);
    await expect(page.locator(`[data-mark-layer] button[data-site-id="${first}"]`)).toBeFocused();
    // A chip is drawn only once the map has stopped, so wait out the fly before looking for one.
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __exploreMap?: { isMoving(): boolean } }).__exploreMap?.isMoving()))
      .toBe(false);
    // The chip text starts with the site id: no visible chip is about the site that was never pointed at.
    await expect(page.locator('[data-label-chip][data-visible]').filter({ hasText: first })).toHaveCount(0);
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

test.describe('nearest sites', () => {
  test('a row shows the focus ring only while it has keyboard focus', async ({ page }) => {
    await openExplore(page, `?site=${RECORDED.find((id) => SITES.some((site) => site.site_id === id))!}`);
    const rows = page.getByTestId('nearest-list').getByRole('button');
    await expect(rows.first()).toBeVisible();
    const outlines = () => rows.evaluateAll((elements) => elements.map((element) => getComputedStyle(element).outlineStyle));
    expect(new Set(await outlines())).toEqual(new Set(['none']));
    await rows.first().focus();
    await page.keyboard.press('Tab');
    await expect(rows.nth(1)).toBeFocused();
    const focused = await outlines();
    expect(focused[1]).toBe('solid');
    expect(focused[0]).toBe('none');
  });
});

test.describe('tray marks', () => {
  // Tall enough that the tray shows some rows whole and cuts others off.
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const from of ['sound', 'place'] as const) {
    test(`a mark whose row is scrolled out of the tray is not drawn (opened on the ${from} lens)`, async ({ page }) => {
      // A recorded site opens the Bench, which leaves the tray shorter than its rows.
      const site = RECORDED.find((id) => SITES.some((row) => row.site_id === id))!;
      await openExplore(page, `?site=${site}${from === 'sound' ? '&lens=sound' : ''}`);
      await requireWebGL2(page);
      if (from === 'place') await page.getByRole('radio', { name: 'By sound' }).click();
      const tray = page.locator('[data-tray]');
      await expect(tray.locator('[data-tray-heading]')).toBeVisible();
      const layer = page.locator('[data-mark-layer]');
      await expect(layer).not.toHaveAttribute('data-morphing', '', { timeout: 5000 });
      expect(await tray.evaluate((el) => el.scrollHeight - el.clientHeight)).toBeGreaterThan(24);

      /** Height (px) of each floating mark still drawn outside the tray, and how many marks are whole. */
      const drawn = () =>
        layer.evaluate((root) => {
          const view = root.closest('[data-atlas-stage]') ?? document;
          const box = view.querySelector('[data-tray]')!.getBoundingClientRect();
          const marks = [...root.querySelectorAll<HTMLElement>('[data-floating][data-site-id]')].map((mark) => {
            const rect = mark.getBoundingClientRect();
            const [, top, bottom] = /^inset\(([\d.]+)px 0(?:px)? ([\d.]+)px/.exec(mark.style.clipPath) ?? [null, '0', '0'];
            const from = rect.top + Number(top);
            const to = rect.bottom - Number(bottom);
            return { outside: to <= from ? 0 : Math.max(0, box.top - from) + Math.max(0, to - box.bottom), whole: top === '0' && bottom === '0' };
          });
          return { outside: Math.round(Math.max(...marks.map((mark) => mark.outside))), whole: marks.filter((mark) => mark.whole).length, all: marks.length };
        });
      const atTop = await drawn();
      expect(atTop.all).toBe(SITES.filter((row) => row.reference_role === 'location_only').length);
      expect(atTop.outside).toBe(0);
      expect(atTop.whole).toBeGreaterThan(0);
      expect(atTop.whole).toBeLessThan(atTop.all);

      await tray.evaluate((el) => el.scrollTo(0, el.scrollHeight));
      await expect.poll(async () => (await drawn()).outside).toBe(0);
      expect((await drawn()).whole).toBeGreaterThan(0);
    });
  }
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
