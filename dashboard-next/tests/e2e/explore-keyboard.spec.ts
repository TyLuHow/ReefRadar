import { test, expect, type Locator, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { hasWebGL2, openExplore, searchParam, separatedPair } from './support/explore';

/**
 * The mark layer as one keyboard instrument (06-07, ATLAS-01, UI-SPEC "Keyboard (one composite)"): one tab
 * stop, arrow keys to the nearest mark in that direction, Enter to select, Escape to clear, and focus that
 * never moves because of a selection. Later plans extend this file (table keys, filter rows, sheet and menu
 * focus return).
 *
 * Every test installs mockApi and stubs the OSM tile host through openExplore; the specs run against
 * contract v1 (the default pointer fixture), which has the same sites as v2. Site marks only exist from the
 * sites level, so every test opens a camera at zoom 9.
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

/** The site id of the mark that has focus, or null when focus is not on a site mark. */
async function focusedSiteId(page: Page): Promise<string | null> {
  return page.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.siteId ?? null);
}

/** True while focus is inside the mark layer. */
async function focusInGroup(page: Page): Promise<boolean> {
  return page.evaluate(() => document.querySelector('[data-mark-layer]')?.contains(document.activeElement) === true);
}

/** The arrow that points from one box towards another along the axis they are farther apart on. */
async function arrowTowards(from: Locator, to: Locator): Promise<'ArrowLeft' | 'ArrowRight' | 'ArrowUp' | 'ArrowDown'> {
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (a === null || b === null) throw new Error('a mark has no bounding box');
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'ArrowRight' : 'ArrowLeft';
  return dy >= 0 ? 'ArrowDown' : 'ArrowUp';
}

test.describe('explore mark keyboard', () => {
  test('marks: one tab stop, arrows, Enter, Escape', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    // The first site of the pair is selected, so it holds the one tab stop and is on screen.
    await openExplore(page, `?site=${pair.a.site_id}&${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    const group = page.getByRole('group', { name: 'Sites on the map' });
    const a = markOf(page, pair.a.site_id);
    const b = markOf(page, pair.b.site_id);
    await expect(a).toBeVisible();
    await expect(b).toBeVisible();

    // One tab stop: exactly one mark of the group is in the tab order, and it is the selected one.
    await expect(group.locator('button[data-mark]:not([tabindex="-1"])')).toHaveCount(1);
    await expect(a).toHaveAttribute('tabindex', '0');

    // One Tab from the Atlas header reaches the group, the next Tab leaves it.
    await page.getByRole('button', { name: 'Copy link' }).focus();
    await page.keyboard.press('Tab');
    await expect(a).toBeFocused();
    await page.keyboard.press('Tab');
    expect(await focusInGroup(page)).toBe(false);
    await page.keyboard.press('Shift+Tab');
    await expect(a).toBeFocused();

    // An arrow towards the other mark moves focus to a mark, never selects, and never touches the URL.
    const urlBefore = page.url();
    await page.keyboard.press(await arrowTowards(a, b));
    await expect.poll(() => focusedSiteId(page)).not.toBe(pair.a.site_id);
    const neighbour = await focusedSiteId(page);
    expect(neighbour).not.toBeNull();
    expect(page.url()).toBe(urlBefore);
    expect(searchParam(page, 'site')).toBe(pair.a.site_id);
    // The tab stop followed focus.
    await expect(markOf(page, neighbour!)).toHaveAttribute('tabindex', '0');
    await expect(a).toHaveAttribute('tabindex', '-1');

    // Enter selects the focused mark and keeps focus on it; the live region says so.
    await page.keyboard.press('Enter');
    await expect.poll(() => searchParam(page, 'site')).toBe(neighbour);
    await expect(markOf(page, neighbour!)).toBeFocused();
    await expect(markOf(page, neighbour!)).toHaveAttribute('aria-pressed', 'true');
    const live = page.locator('[role="status"][aria-live="polite"]');
    await expect(live).toHaveText(/^Selected /);
    await expect(live).toContainText(neighbour!);

    // Escape clears the selection and keeps focus.
    await page.keyboard.press('Escape');
    await expect.poll(() => searchParam(page, 'site')).toBeNull();
    await expect(markOf(page, neighbour!)).toBeFocused();
    await expect(markOf(page, neighbour!)).toHaveAttribute('aria-pressed', 'false');
  });
});
