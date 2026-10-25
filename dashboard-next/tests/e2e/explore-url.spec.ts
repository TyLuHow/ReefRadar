import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import {
  exploreMapState,
  hasWebGL2,
  historyLength,
  isolatedSite,
  openExplore,
  searchParam,
  separatedPair,
  stubOsmTiles,
} from './support/explore';

/**
 * The /explore URL as the persisted view state (06-03, PERSIST-01). Proven end to end on the selection and
 * the camera: a copied URL reopened in a fresh browser context restores both; a selection pushes history, a
 * pan only replaces it, and Back undoes the selection and the camera follows; rapid selections settle on the
 * last one; the contract pin `cv` survives a selection push. The other keys are covered by the unit tests
 * (tests/unit/explore-url.test.ts) and by the every-key restore spec of plan 06-17.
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
  dataset_id: string;
  dataset_name: string;
  status: string;
  latitude: number;
  longitude: number;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: SiteRow[] }).sites;
const TARGET = isolatedSite(SITES);
/** The site ids that have a committed recording: the only sites that can join a compare set. */
const RECORDED = new Set(
  (
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
      excerpts: { site_id: string }[];
    }
  ).excerpts.map((excerpt) => excerpt.site_id),
);
/** The slug the URL and the Place card use for a region (mirrors src/features/explore/ids.ts clusterSlug). */
const slugOfRegion = (region: string): string =>
  region
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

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

function markOf(page: Page, siteId: string) {
  return page.getByRole('button', { name: new RegExp(`^${siteId},`) });
}

function cameraQuery(camera: { lat: number; lng: number; z: number }): string {
  return `lat=${camera.lat.toFixed(5)}&lng=${camera.lng.toFixed(5)}&z=${camera.z}`;
}

const TARGET_CAMERA = { lat: TARGET.latitude, lng: TARGET.longitude, z: 12 };

test.describe('explore URL state', () => {
  test('fresh context restores selection and camera', async ({ page, browser }, testInfo) => {
    await openExplore(page, `?site=${TARGET.site_id}&lat=${TARGET.latitude}&lng=${TARGET.longitude}&z=9.5`);
    await requireWebGL2(page);

    // The URL a visitor would copy.
    const copied = new URL(await page.evaluate(() => window.location.href));
    expect(copied.searchParams.get('site')).toBe(TARGET.site_id);
    const lat = Number(copied.searchParams.get('lat'));
    const lng = Number(copied.searchParams.get('lng'));
    const z = Number(copied.searchParams.get('z'));

    // A browser context with no stored state at all.
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    try {
      const fresh = await context.newPage();
      await openExplore(fresh, copied.search);
      const mark = markOf(fresh, TARGET.site_id);
      await expect(mark).toBeVisible();
      await expect(mark).toHaveAttribute('aria-pressed', 'true');
      await expect(fresh.getByRole('complementary', { name: 'Inspector' })).toContainText(TARGET.site_id);
      const camera = await exploreMapState(fresh);
      expect(Math.abs(camera.lat - lat)).toBeLessThan(0.0005);
      expect(Math.abs(camera.lng - lng)).toBeLessThan(0.0005);
      expect(Math.abs(camera.zoom - z)).toBeLessThan(0.005);
      expectNoUnhandledApiCalls(fresh);
    } finally {
      await context.close();
    }
  });

  test('history: select pushes, pan replaces, Back undoes the selection', async ({ page }) => {
    await openExplore(page, `?${cameraQuery(TARGET_CAMERA)}`);
    await requireWebGL2(page);

    const mark = markOf(page, TARGET.site_id);
    await expect(mark).toBeVisible();
    const before = await exploreMapState(page);
    const startLength = await historyLength(page);

    // A selection is one new history entry.
    await mark.click();
    await expect.poll(() => searchParam(page, 'site')).toBe(TARGET.site_id);
    await expect.poll(() => historyLength(page)).toBe(startLength + 1);

    // A pan changes the camera in the URL and adds nothing to history.
    const lngBefore = searchParam(page, 'lng');
    const atlas = await page.getByRole('region', { name: 'Atlas' }).boundingBox();
    if (atlas === null) throw new Error('the Atlas has no bounding box');
    const from = { x: atlas.x + 80, y: atlas.y + atlas.height / 2 + 120 };
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 160, from.y, { steps: 12 });
    await page.mouse.up();
    await expect.poll(() => searchParam(page, 'lng')).not.toBe(lngBefore);
    expect(searchParam(page, 'site')).toBe(TARGET.site_id);
    expect(await historyLength(page)).toBe(startLength + 1);

    // Back leaves the selection behind and the camera follows the entry's own camera.
    await page.goBack();
    await expect.poll(() => searchParam(page, 'site')).toBeNull();
    await expect(mark).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(async () => (await exploreMapState(page)).lng).toBeCloseTo(before.lng, 3);
    await expect.poll(async () => (await exploreMapState(page)).lat).toBeCloseTo(before.lat, 3);
    await expect.poll(async () => (await exploreMapState(page)).zoom).toBeCloseTo(before.zoom, 2);

    // Forward re-selects, and the camera follows that entry (the panned one) without a move loop.
    await page.goForward();
    await expect.poll(() => searchParam(page, 'site')).toBe(TARGET.site_id);
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(async () => (await exploreMapState(page)).lng).toBeCloseTo(Number(searchParam(page, 'lng')), 3);
    expect(await historyLength(page)).toBe(startLength + 1);
  });

  test('rapid sequential selections settle on the last', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    const a = markOf(page, pair.a.site_id);
    const b = markOf(page, pair.b.site_id);
    await expect(a).toBeVisible();
    await expect(b).toBeVisible();
    // A then B with nothing awaited between them: both writes can land in one throttle window.
    await a.click();
    await b.click();

    await expect.poll(() => searchParam(page, 'site')).toBe(pair.b.site_id);
    // Give any late flush time to revert the state; it must not.
    await page.waitForTimeout(500);
    expect(searchParam(page, 'site')).toBe(pair.b.site_id);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector).toContainText(pair.b.site_id);
    await expect(a).toHaveAttribute('aria-pressed', 'false');
    await expect(b).toHaveAttribute('aria-pressed', 'true');
  });

  test('cv survives a selection push', async ({ page }) => {
    await openExplore(page, `?cv=1&${cameraQuery(TARGET_CAMERA)}`);
    await requireWebGL2(page);

    await markOf(page, TARGET.site_id).click();
    await expect.poll(() => searchParam(page, 'site')).toBe(TARGET.site_id);
    expect(searchParam(page, 'cv')).toBe('1');
  });

  test('unknown id is cleaned with one replace', async ({ page }) => {
    await openExplore(page);
    const baseline = await historyLength(page);

    // Opening the link is one navigation; the cleanup must add nothing to it.
    await page.goto('/explore/?site=nope', { waitUntil: 'load' });
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector).toContainText('No site with the id “nope” in contract v1.');
    await expect.poll(() => searchParam(page, 'site')).toBeNull();
    await expect(inspector).toContainText('Select a site or a cluster.');
    expect(await historyLength(page)).toBe(baseline + 1);
  });

  /**
   * Success criterion 4 (PERSIST-01): a workspace built through the controls alone (no hand-written query) is
   * reproduced exactly by opening its address in a browser context that has no stored state. Every key of the
   * UI-SPEC table is set through the UI: view, lens, site, cluster is exclusive with site and is covered by
   * the unit tests, status, place, the exclude flag, sort, cmp, bench and the camera. The history deltas are
   * asserted action by action: a selection, a lens switch, a view switch and a compare change are one entry
   * each; a filter, a sort, a bench toggle, a pan and a zoom add none.
   *
   * The sites the test drives are chosen from the committed contract and manifest: the place with the most
   * recorded sites that survive an Exclude of Healthy and Restored (mid).
   */
  test('success criterion 4: every key restored in a fresh context', async ({ page, browser }, testInfo) => {
    const EXCLUDED = ['healthy', 'restored_mid'];
    const survivors = SITES.filter((site) => !EXCLUDED.includes(site.status));
    const byRegion = new Map<string, SiteRow[]>();
    for (const site of survivors) {
      if (RECORDED.has(site.site_id)) byRegion.set(site.region, [...(byRegion.get(site.region) ?? []), site]);
    }
    const [region, recordedSurvivors] = [...byRegion.entries()].sort(
      (a, b) => b[1].length - a[1].length || (a[0] < b[0] ? -1 : 1),
    )[0]!;
    expect(recordedSurvivors.length, `${region} has two recorded sites that survive the exclusion`).toBeGreaterThanOrEqual(2);
    const [first, second] = [...recordedSurvivors].sort((a, b) => (a.site_id < b.site_id ? -1 : 1)) as [SiteRow, SiteRow];
    const slug = slugOfRegion(region);
    const visibleAfterFilters = survivors.filter((site) => site.region === region).length;

    const row = (facet: string, value: string) => page.locator(`[data-facet-row="${facet}:${value}"]`);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const bench = page.getByRole('region', { name: 'Listening bench' });

    /** One action: it runs, settles on its URL effect, and changes the history length by exactly `delta`. */
    async function step(label: string, delta: number, action: () => Promise<unknown>, settled: () => Promise<unknown>) {
      const before = await historyLength(page);
      await action();
      await settled();
      expect(await historyLength(page), `history after "${label}"`).toBe(before + delta);
    }
    async function panAtlas() {
      const atlas = await page.getByRole('region', { name: 'Atlas' }).boundingBox();
      if (atlas === null) throw new Error('the Atlas has no bounding box');
      // A corner of the map: no hexagon or mark sits there, so the drag pans instead of pressing a control.
      const from = { x: atlas.x + 30, y: atlas.y + 30 };
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x + 170, from.y + 40, { steps: 12 });
      await page.mouse.up();
    }

    await openExplore(page);
    await requireWebGL2(page);
    expect(searchParam(page, 'lat')).toBeNull();

    // Camera: a pan, then a zoom. Neither adds a history entry.
    await step('pan', 0, panAtlas, () => expect.poll(() => searchParam(page, 'lng')).not.toBeNull());
    const zoomBefore = searchParam(page, 'z');
    await step(
      'zoom in',
      0,
      () => page.getByRole('button', { name: 'Zoom in', exact: true }).click(),
      () => expect.poll(() => searchParam(page, 'z')).not.toBe(zoomBefore),
    );

    // Filters: the Status card, two values, then Exclude. A filter is a replace.
    const statusKey = () => (searchParam(page, 'status') ?? '').split(',').sort().join(',');
    await step('status value 1', 0, () => row('status', EXCLUDED[0]!).click(), () => expect.poll(statusKey).toBe(EXCLUDED[0]!));
    await step('status value 2', 0, () => row('status', EXCLUDED[1]!).click(), () => expect.poll(statusKey).toBe([...EXCLUDED].sort().join(',')));
    await step(
      'status Exclude',
      0,
      () => page.locator('[data-facet="status"]').getByRole('radio', { name: 'Exclude', exact: true }).click(),
      () => expect.poll(() => searchParam(page, 'status_x')).toBe('1'),
    );
    await step('place', 0, () => row('place', slug).click(), () => expect.poll(() => searchParam(page, 'place')).toBe(slug));
    await expect(page.locator('[data-count-line]')).toHaveText(`${visibleAfterFilters} of ${SITES.length} sites`);

    // The Table view is a push; sorting it is a replace; the lens toggle is absent there.
    await step(
      'view: Table',
      1,
      () => page.getByRole('radio', { name: 'Table', exact: true }).click(),
      () => expect.poll(() => searchParam(page, 'view')).toBe('table'),
    );
    const datasetHeader = page.getByRole('region', { name: 'Site table' }).getByRole('columnheader', { name: 'Dataset' });
    await step('sort asc', 0, () => datasetHeader.click(), () => expect.poll(() => searchParam(page, 'sort')).toBe('dataset:asc'));
    await step('sort desc', 0, () => datasetHeader.click(), () => expect.poll(() => searchParam(page, 'sort')).toBe('dataset:desc'));
    await expect(datasetHeader).toHaveAttribute('aria-sort', 'descending');

    // The address of the Table view (the `view` key), reopened in its own fresh context: the view, the sort and the
    // filters come back. A page opened on `?view=table` never builds a map, so it is opened without waiting for one.
    const tableAddress = new URL(await page.evaluate(() => window.location.href));
    expect(tableAddress.searchParams.get('view')).toBe('table');
    const tableContext = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    try {
      const tablePage = await tableContext.newPage();
      await mockApi(tablePage);
      await stubOsmTiles(tablePage);
      await tablePage.goto(`/explore/${tableAddress.search}`, { waitUntil: 'load' });
      const table = tablePage.getByRole('region', { name: 'Site table' });
      await expect(table).toBeVisible();
      await expect(table.getByRole('columnheader', { name: 'Dataset' })).toHaveAttribute('aria-sort', 'descending');
      await expect(table.locator('[data-site-row]')).toHaveCount(visibleAfterFilters);
      await expect(tablePage.getByRole('radio', { name: 'Table', exact: true })).toBeChecked();
      expectNoUnhandledApiCalls(tablePage);
    } finally {
      await tableContext.close();
    }
    await step(
      'view: Map',
      1,
      () => page.getByRole('radio', { name: 'Map', exact: true }).click(),
      () => expect.poll(() => searchParam(page, 'view')).toBeNull(),
    );

    // Fly to the place (a camera move: no history), so the place's own marks stand apart from each other.
    await step(
      'fly to place',
      0,
      () => page.locator(`[data-fly-to="${slug}"]`).click(),
      () => expect.poll(async () => (await exploreMapState(page)).zoom).toBeGreaterThan(8),
    );
    await expect(page.locator('[data-mark-layer] button[data-mark]')).toHaveCount(visibleAfterFilters);

    // Selection and compare: each is one history entry. The Inspector adds the selected site to the compare set.
    const addToCompare = inspector.getByRole('button', { name: 'Add to compare', exact: true });
    await step(
      `select ${first.site_id}`,
      1,
      () => markOf(page, first.site_id).click(),
      () => expect.poll(() => searchParam(page, 'site')).toBe(first.site_id),
    );
    await step('compare 1', 1, () => addToCompare.click(), () => expect.poll(() => searchParam(page, 'cmp')).toBe(first.site_id));
    await step(
      `select ${second.site_id}`,
      1,
      () => markOf(page, second.site_id).click(),
      () => expect.poll(() => searchParam(page, 'site')).toBe(second.site_id),
    );
    await step(
      'compare 2',
      1,
      () => addToCompare.click(),
      () => expect.poll(() => searchParam(page, 'cmp')).toBe(`${first.site_id},${second.site_id}`),
    );

    // The Bench is open for a recorded site; collapsing it is a replace.
    await expect(bench.getByRole('button', { name: 'Collapse bench' })).toBeVisible();
    await step(
      'bench collapse',
      0,
      () => bench.getByRole('button', { name: 'Collapse bench' }).click(),
      () => expect.poll(() => searchParam(page, 'bench')).toBe('0'),
    );

    // The camera as the URL carries it, once the URL and the live map agree (the last move has been written).
    const urlCamera = () => ({
      lat: Number(searchParam(page, 'lat')),
      lng: Number(searchParam(page, 'lng')),
      z: Number(searchParam(page, 'z')),
    });
    await expect
      .poll(async () => {
        const live = await exploreMapState(page);
        const url = urlCamera();
        return Math.max(Math.abs(live.lat - url.lat), Math.abs(live.lng - url.lng), Math.abs(live.zoom - url.z));
      })
      .toBeLessThan(0.006);
    const camera = urlCamera();
    expect(Number.isFinite(camera.lat) && Number.isFinite(camera.lng) && Number.isFinite(camera.z)).toBe(true);

    // The lens is a push, and the camera stays in the address while the sound lens holds its fixed frame.
    await step(
      'lens: By sound',
      1,
      () => page.getByRole('radio', { name: 'By sound', exact: true }).click(),
      () => expect.poll(() => searchParam(page, 'lens')).toBe('sound'),
    );
    expect(urlCamera()).toEqual(camera);

    // The address a visitor would copy.
    const copied = new URL(await page.evaluate(() => window.location.href));
    for (const key of ['lens', 'site', 'status', 'place', 'status_x', 'sort', 'cmp', 'bench', 'lat', 'lng', 'z']) {
      expect(copied.searchParams.get(key), `the copied address carries ${key}`).not.toBeNull();
    }
    // The Map view is the default and is not written; the Table view is, and is restored below from its own address.
    expect(copied.searchParams.get('view')).toBeNull();

    // A browser context with no stored state at all.
    const context = await browser.newContext({ baseURL: testInfo.project.use.baseURL });
    try {
      const fresh = await context.newPage();
      await openExplore(fresh, copied.search);
      const freshInspector = fresh.getByRole('complementary', { name: 'Inspector' });

      await expect(fresh.getByRole('radio', { name: 'By sound', exact: true })).toBeChecked();
      for (const status of EXCLUDED) {
        await expect(fresh.locator(`[data-facet-row="status:${status}"]`)).toHaveAttribute('aria-pressed', 'true');
      }
      await expect(fresh.locator('[data-facet="status"]').getByRole('radio', { name: 'Exclude', exact: true })).toBeChecked();
      await expect(fresh.locator(`[data-facet-row="place:${slug}"]`)).toHaveAttribute('aria-pressed', 'true');
      await expect(freshInspector).toContainText(second.site_id);
      const freshBench = fresh.getByRole('region', { name: 'Listening bench' });
      await expect(freshBench.getByRole('button', { name: `A · ${first.site_id}`, exact: true })).toBeVisible();
      await expect(freshBench.getByRole('button', { name: `B · ${second.site_id}`, exact: true })).toBeVisible();
      await expect(freshBench.getByRole('button', { name: 'Expand bench' })).toHaveAttribute('aria-expanded', 'false');
      await expect(fresh.locator('[data-count-line]')).toHaveText(`${visibleAfterFilters} of ${SITES.length} sites`);

      // The sort comes back with the Table view.
      await fresh.getByRole('radio', { name: 'Table', exact: true }).click();
      await expect(
        fresh.getByRole('region', { name: 'Site table' }).getByRole('columnheader', { name: 'Dataset' }),
      ).toHaveAttribute('aria-sort', 'descending');

      // The camera comes back with the Map, within the rounding step.
      await fresh.getByRole('radio', { name: 'Map', exact: true }).click();
      await fresh.getByRole('radio', { name: 'By place', exact: true }).click();
      await expect.poll(async () => Math.abs((await exploreMapState(fresh)).lat - camera.lat)).toBeLessThan(0.0005);
      await expect.poll(async () => Math.abs((await exploreMapState(fresh)).lng - camera.lng)).toBeLessThan(0.0005);
      await expect.poll(async () => Math.abs((await exploreMapState(fresh)).zoom - camera.z)).toBeLessThan(0.005);
      expectNoUnhandledApiCalls(fresh);
    } finally {
      await context.close();
    }

    // Back after "select, then pan" returns to the entry before the selection (the original context).
    await step(
      'lens: By place',
      1,
      () => page.getByRole('radio', { name: 'By place', exact: true }).click(),
      () => expect.poll(() => searchParam(page, 'lens')).toBeNull(),
    );
    await expect(markOf(page, first.site_id)).toBeVisible();
    const preSelection = new URL(page.url());
    expect(preSelection.searchParams.get('site')).toBe(second.site_id);
    await step(
      'select, then pan: select',
      1,
      () => markOf(page, first.site_id).click(),
      () => expect.poll(() => searchParam(page, 'site')).toBe(first.site_id),
    );
    const lngBeforePan = searchParam(page, 'lng');
    await step('select, then pan: pan', 0, panAtlas, () => expect.poll(() => searchParam(page, 'lng')).not.toBe(lngBeforePan));
    expect(searchParam(page, 'site')).toBe(first.site_id);
    await page.goBack();
    await expect.poll(() => searchParam(page, 'site')).toBe(second.site_id);
    for (const key of ['lens', 'status', 'status_x', 'place', 'sort', 'cmp', 'bench']) {
      expect(searchParam(page, key), `${key} after Back`).toBe(preSelection.searchParams.get(key));
    }
    await expect(markOf(page, second.site_id)).toHaveAttribute('aria-pressed', 'true');
  });

  test('skip links come first in the tab order and move focus into the regions', async ({ page }) => {
    await openExplore(page);
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to Atlas' })).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(page.getByRole('link', { name: 'Skip to Inspector' })).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeFocused();
    await page.getByRole('link', { name: 'Skip to Atlas' }).focus();
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Atlas' })).toBeFocused();
  });

  test('a selection is announced in the live region and focus stays on the mark', async ({ page }) => {
    await openExplore(page, `?${cameraQuery(TARGET_CAMERA)}`);
    await requireWebGL2(page);
    const mark = markOf(page, TARGET.site_id);
    await mark.click();
    const live = page.getByRole('status').filter({ hasText: 'Inspector updated.' });
    await expect(live).toHaveText(new RegExp(`^Selected ${TARGET.site_id}, .+, ${TARGET.dataset_name}\\. Inspector updated\\.$`));
    await expect(mark).toBeFocused();
  });

  test('the header counts the sites and Copy link copies the address', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await openExplore(page, '?cv=1');
    await expect(page.getByText(`${SITES.length} sites`, { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Copy link', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Link copied' })).toBeVisible();
    await expect(page.getByRole('status').filter({ hasText: 'Link copied.' })).toHaveCount(1);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(page.url());
  });

  test('the attribution row lists the citation of every dataset in the contract', async ({ page }) => {
    await openExplore(page);
    const citations = JSON.parse(
      fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'citations.json'), 'utf8'),
    ) as { citations: Record<string, unknown> };
    const datasets = new Set(SITES.map((site) => site.dataset_id));
    const cited = [...datasets].filter((id) => Object.hasOwn(citations.citations, id));
    expect(cited.length).toBeGreaterThan(0);

    const row = page.getByRole('region', { name: 'Dataset attribution' });
    await row.scrollIntoViewIfNeeded();
    await expect(row).toBeVisible();
    await expect(row.locator('footer')).toHaveCount(cited.length);
    // Reachable by page scroll: the row sits below the first screen.
    expect(await page.evaluate(() => document.documentElement.scrollHeight > window.innerHeight)).toBe(true);
  });
});
