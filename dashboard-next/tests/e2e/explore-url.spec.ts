import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import {
  exploreMapState,
  hasWebGL2,
  historyLength,
  isolatedSite,
  openExplore,
  searchParam,
  separatedPair,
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
  latitude: number;
  longitude: number;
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
