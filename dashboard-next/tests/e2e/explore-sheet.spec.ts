import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { hasWebGL2, openExplore, searchParam, separatedPair } from './support/explore';

/**
 * The Inspector bottom sheet and the responsive workspace (06-13, UI-SPEC "Tablet and phone: Inspector bottom
 * sheet (D-03)", ATLAS-01, ATLAS-05, ATLAS-07). Below 1024 px the Inspector is a sheet with three snaps: Peek, Half
 * (a non-modal aside, the map stays interactive) and Full (a modal dialog). Below 1280 px the filter rail is behind
 * a Filters button.
 *
 * Every test installs mockApi and stubs the OSM tile host through openExplore; the specs run against contract v1
 * (the default pointer fixture), which has the same sites as v2. Site marks only exist from the sites level, so the
 * mark tests open a camera at zoom 9. The dragging of the sheet is a manual check on a real tablet (UI-SPEC manual
 * review, "Dragging the bottom sheet"); the button and keyboard paths are asserted here.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  region: string;
  latitude: number;
  longitude: number;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: SiteRow[] }).sites;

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

/** The Inspector sheet below 1024 px: a complementary landmark in Peek and Half. */
function sheetOf(page: Page) {
  return page.getByRole('complementary', { name: 'Inspector' });
}

/** Move the map so the content sits `dy` px higher on screen, with no animation; resolves once the map is idle. */
async function liftMap(page: Page, dy: number): Promise<void> {
  await page.evaluate(async (offset) => {
    const map = (window as unknown as { __exploreMap: { panBy(by: [number, number], options: { duration: number }): void; once(type: string, listener: () => void): void } })
      .__exploreMap;
    await new Promise<void>((resolve) => {
      map.once('idle', () => resolve());
      map.panBy([0, offset], { duration: 0 });
    });
  }, dy);
}

test.describe('inspector sheet', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('sheet: half on first selection, full, Escape steps down', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    // Nothing is selected: the sheet is at Peek and there is no dialog.
    const sheet = sheetOf(page);
    await expect(sheet).toHaveAttribute('data-snap', 'peek');
    await expect(page.getByRole('dialog')).toHaveCount(0);

    // Bring the pair into the part of the map that stays above a half-height sheet, then select the first mark.
    await liftMap(page, 200);
    await markOf(page, pair.a.site_id).click();
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await expect(sheet.getByTestId('site-id')).toContainText(pair.a.site_id);
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(searchParam(page, 'site')).toBe(pair.a.site_id);

    // The map is still interactive: another mark can be chosen and the Inspector follows.
    const sheetTop = (await sheet.boundingBox())!.y;
    const second = markOf(page, pair.b.site_id);
    const box = (await second.boundingBox())!;
    expect(box.y + box.height, 'the second mark lies above the half sheet').toBeLessThan(sheetTop);
    await second.click();
    await expect.poll(() => searchParam(page, 'site')).toBe(pair.b.site_id);
    await expect(sheet.getByTestId('site-id')).toContainText(pair.b.site_id);

    // Expand to Full: a modal dialog, the page behind it hidden, focus on the Inspector heading.
    await sheet.getByRole('button', { name: 'Expand details', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();
    await expect(dialog).toHaveAttribute('aria-modal', 'true');
    await expect(dialog.getByTestId('site-id')).toBeFocused();
    await expect(dialog.getByRole('button', { name: 'Collapse details', exact: true })).toHaveAttribute('aria-expanded', 'true');

    // Escape steps down to Half, returns focus to the handle button, and keeps the selection.
    await page.keyboard.press('Escape');
    await expect(dialog).toHaveCount(0);
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await expect(sheet.getByRole('button', { name: 'Expand details', exact: true })).toBeFocused();
    expect(searchParam(page, 'site')).toBe(pair.b.site_id);

    // Escape again steps down to Peek; the selection and the ring stay.
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveAttribute('data-snap', 'peek');
    expect(searchParam(page, 'site')).toBe(pair.b.site_id);
    await expect(sheet.getByTestId('sheet-peek')).toContainText(pair.b.site_id);
  });
});
