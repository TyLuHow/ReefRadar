import { test, expect, type Locator, type Page } from '@playwright/test';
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
  status: string;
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

function sitesWord(n: number): string {
  return `${n} ${n === 1 ? 'site' : 'sites'}`;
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

  test('sheet: a mark the sheet would cover is brought into view above it', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    // The pair sits at the middle of the map, which a half-height sheet covers. Choosing a mark raises the sheet and
    // the camera moves so the selected mark ends above it (camera padding equal to the sheet height).
    const sheet = sheetOf(page);
    const mark = markOf(page, pair.a.site_id);
    const before = (await mark.boundingBox())!;
    expect(before.y + before.height, 'the mark starts where a half sheet (the lower 512 px) will cover it').toBeGreaterThan(512);
    await mark.click();
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await expect
      .poll(
        async () => {
          const top = (await sheet.boundingBox())!.y;
          const box = await mark.boundingBox();
          return box === null ? Infinity : box.y + box.height - top;
        },
        { timeout: 10_000 },
      )
      .toBeLessThan(0);
  });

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

test.describe('filters below 1280', () => {
  test.use({ viewport: { width: 1100, height: 800 } });

  test('filters behind a button below 1280', async ({ page }) => {
    await openExplore(page);
    const total = SITES.length;
    const healthy = SITES.filter((site) => site.status === 'healthy').length;

    // The rail is not docked: the Filters button is in the Atlas header and the Inspector is the narrow docked panel.
    await expect(page.getByRole('complementary', { name: 'Filters' })).toHaveCount(0);
    const button = page.getByRole('button', { name: 'Filters', exact: true });
    await expect(button).toBeVisible();
    expect((await page.getByRole('complementary', { name: 'Inspector' }).boundingBox())!.width).toBe(360);

    // The Phase 4 Sheet opens at the right with the same cards, and the count follows a choice at once.
    await button.click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet).toBeVisible();
    await expect(sheet.locator('[data-showing-line]')).toHaveText(`Showing ${total} of ${sitesWord(total)}`);
    await sheet.locator('[data-facet-row="status:healthy"]').click();
    await expect(sheet.locator('[data-showing-line]')).toHaveText(`Showing ${healthy} of ${sitesWord(total)}`);
    await expect.poll(() => searchParam(page, 'status')).toBe('healthy');

    // The primary button names the number of sites and closes the sheet.
    await sheet.getByRole('button', { name: `Show ${sitesWord(healthy)}`, exact: true }).click();
    await expect(sheet).toHaveCount(0);
    await expect(page.locator('[data-count-line]')).toHaveText(`${healthy} of ${sitesWord(total)}`);

    // The button carries the number of active filters.
    await expect(page.getByRole('button', { name: 'Filters (1)', exact: true })).toBeVisible();
  });
});

test.describe('bench in the Inspector', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('bench: the Site view holds the Bench section below 1024', async ({ page }) => {
    await openExplore(page, '?site=ind_H1');
    // A site in the URL opens the sheet at Half; there is no strip under the Atlas below 1024 px.
    const sheet = sheetOf(page);
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    const bench = sheet.getByTestId('site-bench');
    await expect(bench.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
    await expect(bench.getByRole('group', { name: 'Playback', exact: true })).toHaveAttribute('data-transport-status', 'idle');
    await expect(bench.getByTestId('bench-attribution')).toContainText('Audio: ');
    expect((await bench.locator('[data-well]').first().boundingBox())!.height).toBe(160);
    await expect(page.locator('section[aria-label="Listening bench"]')).toHaveCount(0);
  });
});

test.describe('sheet peek and drag', () => {
  test.use({ viewport: { width: 768, height: 1024 } });

  test('sheet: peek content and remembered snap', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);
    const sheet = sheetOf(page);

    // Nothing selected: one line with the number of sites, and nothing to open.
    await expect(sheet).toHaveAttribute('data-snap', 'peek');
    await expect(sheet.getByTestId('sheet-peek')).toHaveText(`${sitesWord(SITES.length)} · Select a site or a cluster`);
    await expect(sheet.getByRole('button', { name: 'Open details', exact: true })).toHaveCount(0);

    // The first selection opens Half. The visitor then chooses Peek (the handle button, Escape).
    await liftMap(page, 200);
    await markOf(page, pair.a.site_id).click();
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await sheet.getByRole('button', { name: 'Expand details', exact: true }).focus();
    await page.keyboard.press('Escape');
    await expect(sheet).toHaveAttribute('data-snap', 'peek');

    // A later selection keeps Peek: the line names the site and its status, and "Open details" raises Half.
    await markOf(page, pair.b.site_id).click();
    await expect.poll(() => searchParam(page, 'site')).toBe(pair.b.site_id);
    await expect(sheet).toHaveAttribute('data-snap', 'peek');
    await expect(sheet.getByTestId('sheet-peek')).toContainText(pair.b.site_id);
    await expect(sheet.getByTestId('sheet-peek').locator('svg[data-status]')).toBeVisible();
    await sheet.getByRole('button', { name: 'Open details', exact: true }).click();
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await expect(sheet.getByTestId('site-id')).toContainText(pair.b.site_id);
  });

  test('sheet: dragging the handle snaps by direction with a 25% threshold and never touches the selection', async ({ page }) => {
    await openExplore(page, '?site=ind_H1');
    const sheet = sheetOf(page);
    await expect(sheet).toHaveAttribute('data-snap', 'half');

    const dragBy = async (area: Locator, dy: number) => {
      // A sheet that is still settling from the last snap has not reached the handle row's final place (200 ms).
      await page.waitForTimeout(350);
      const box = (await area.boundingBox())!;
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + dy / 2, { steps: 4 });
      await page.mouse.move(x, y + dy, { steps: 4 });
      await page.mouse.up();
    };

    // Half to Full needs more than 25% of the way (about 104 px): 40 px up returns to Half, 200 px up opens Full.
    await dragBy(sheet.locator('[data-sheet-drag]'), -40);
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await dragBy(sheet.locator('[data-sheet-drag]'), -200);
    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    // Full to Half the same way, from the dialog's own handle row.
    await dragBy(dialog.locator('[data-sheet-drag]'), 40);
    await expect(dialog).toBeVisible();
    await dragBy(dialog.locator('[data-sheet-drag]'), 200);
    await expect(dialog).toHaveCount(0);
    await expect(sheet).toHaveAttribute('data-snap', 'half');

    // Half to Peek: a small pull returns, a long one lowers it.
    await dragBy(sheet.locator('[data-sheet-drag]'), 50);
    await expect(sheet).toHaveAttribute('data-snap', 'half');
    await dragBy(sheet.locator('[data-sheet-drag]'), 250);
    await expect(sheet).toHaveAttribute('data-snap', 'peek');

    // The drag moved the sheet and nothing else.
    expect(searchParam(page, 'site')).toBe('ind_H1');
    await expect(sheet.getByTestId('sheet-peek')).toContainText('ind_H1');
  });
});
