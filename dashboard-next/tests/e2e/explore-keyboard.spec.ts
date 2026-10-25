import { test, expect, type Locator, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { hasWebGL2, openExplore, searchParam, separatedPair } from './support/explore';
import { STATUS_LABELS, type HabitatStatus } from '../../src/features/ui/status-shapes';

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
  status: HabitatStatus;
  dataset_name: string;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: SiteRow[] }).sites;
const SITE_IDS = SITES.map((site) => site.site_id).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/** The chip text the UI-SPEC defines for a site: "{site_id} · {Status word} · {Dataset}". */
function expectedChip(site: SiteRow): string {
  return `${site.site_id} · ${STATUS_LABELS[site.status]} · ${site.dataset_name}`;
}

// ---- Web Mercator pixel maths (MapLibre uses 512 px tiles) ------------------

function toPixel(lng: number, lat: number, zoom: number): { x: number; y: number } {
  const size = 512 * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

function fromPixel(x: number, y: number, zoom: number): { lng: number; lat: number } {
  const size = 512 * 2 ** zoom;
  return { lng: (x / size) * 360 - 180, lat: (Math.atan(Math.sinh(Math.PI * (1 - (2 * y) / size))) * 180) / Math.PI };
}

/**
 * Two sites whose marks sit 28 to 38 px apart (so their 44 px hit areas overlap while the marks themselves are
 * more than the 24 px spacing apart and are not displaced), with no other site within 70 px of either: the
 * first such pair by zoom (a quarter level at a time from 6) and then by site ids.
 */
function closePair(): { a: SiteRow; b: SiteRow; camera: { lat: number; lng: number; z: number } } {
  const ordered = [...SITES].sort((s, t) => (s.site_id < t.site_id ? -1 : s.site_id > t.site_id ? 1 : 0));
  for (let zoom = 6; zoom <= 16; zoom += 0.25) {
    const at = new Map(ordered.map((site) => [site.site_id, toPixel(site.longitude, site.latitude, zoom)]));
    const gap = (one: SiteRow, other: SiteRow) => Math.hypot(at.get(one.site_id)!.x - at.get(other.site_id)!.x, at.get(one.site_id)!.y - at.get(other.site_id)!.y);
    for (const [index, a] of ordered.entries()) {
      for (const b of ordered.slice(index + 1)) {
        const distance = gap(a, b);
        if (distance < 28 || distance > 38) continue;
        if (!ordered.every((other) => other === a || other === b || (gap(other, a) >= 70 && gap(other, b) >= 70))) continue;
        const p = at.get(a.site_id)!;
        const q = at.get(b.site_id)!;
        const middle = fromPixel((p.x + q.x) / 2, (p.y + q.y) / 2, zoom);
        return { a, b, camera: { lat: middle.lat, lng: middle.lng, z: zoom } };
      }
    }
  }
  throw new Error('no two sites have marks 28 to 38 px apart at any zoom from 6 to 16');
}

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
    await page.getByRole('button', { name: 'Copy link', exact: true }).focus();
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

  test('marks: chip on focus and hover, Home and End', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    const chip = page.locator('[data-label-chip]');
    const a = markOf(page, pair.a.site_id);
    await expect(a).toBeVisible();
    await expect(chip).toBeHidden();
    const urlBefore = page.url();

    // Focus shows the chip at once, with the UI-SPEC text and nothing else; it is aria-hidden, and it moves no focus.
    await a.focus();
    await expect(chip).toBeVisible();
    await expect(chip).toHaveText(expectedChip(pair.a));
    await expect(chip).toHaveAttribute('aria-hidden', 'true');
    await expect(chip.locator('audio, img, canvas')).toHaveCount(0);
    await a.blur();
    await expect(chip).toBeHidden();

    // Hover shows it after the delay and links the mark through the hovered id (its ring); leaving hides both.
    await a.hover();
    await expect(a.locator('[data-hover-ring]')).toHaveCount(1);
    await page.waitForTimeout(400);
    await expect(chip).toBeVisible();
    await expect(chip).toHaveText(expectedChip(pair.a));
    await page.mouse.move(2, 2);
    await expect(chip).toBeHidden();
    await expect(a.locator('[data-hover-ring]')).toHaveCount(0);
    expect(page.url()).toBe(urlBefore);

    // Home and End focus the first and last mark by site id, whatever the camera shows.
    await a.focus();
    await page.keyboard.press('Home');
    await expect.poll(() => focusedSiteId(page)).toBe(SITE_IDS[0]);
    await page.keyboard.press('End');
    await expect.poll(() => focusedSiteId(page)).toBe(SITE_IDS[SITE_IDS.length - 1]);
    // Neither key selected anything.
    expect(searchParam(page, 'site')).toBeNull();
  });

  test('marks: where hit areas overlap, a press goes to the nearest centre', async ({ page }) => {
    const pair = closePair();
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    const a = markOf(page, pair.a.site_id);
    const b = markOf(page, pair.b.site_id);
    await expect(a).toBeVisible();
    await expect(b).toBeVisible();
    const boxA = (await a.boundingBox())!;
    const boxB = (await b.boundingBox())!;
    const ax = boxA.x + boxA.width / 2;
    const ay = boxA.y + boxA.height / 2;
    const bx = boxB.x + boxB.width / 2;
    const by = boxB.y + boxB.height / 2;
    // The marks are close enough for their 44 px hit areas to overlap, and far enough apart not to be displaced.
    expect(Math.hypot(bx - ax, by - ay)).toBeGreaterThan(24);
    expect(Math.hypot(bx - ax, by - ay)).toBeLessThan(44);

    // A press 35 percent of the way from A to B is nearer A; one 65 percent of the way is nearer B.
    await page.mouse.click(ax + (bx - ax) * 0.35, ay + (by - ay) * 0.35);
    await expect.poll(() => searchParam(page, 'site')).toBe(pair.a.site_id);
    await expect(a).toBeFocused();
    await page.mouse.click(ax + (bx - ax) * 0.65, ay + (by - ay) * 0.65);
    await expect.poll(() => searchParam(page, 'site')).toBe(pair.b.site_id);
    await expect(b).toBeFocused();
    await expect(b).toHaveAttribute('aria-pressed', 'true');
    await expect(a).toHaveAttribute('aria-pressed', 'false');
  });
});

/** The site id of the table row that has (or contains) focus, or null when focus is not in a row. */
async function focusedRowId(page: Page): Promise<string | null> {
  return page.evaluate(() => (document.activeElement as HTMLElement | null)?.closest<HTMLElement>('[data-site-row]')?.dataset.siteRow ?? null);
}

async function focusInGrid(page: Page): Promise<boolean> {
  return page.evaluate(() => document.querySelector('[role="grid"]')?.contains(document.activeElement) === true);
}

test.describe('explore table keyboard', () => {
  test('table: one tab stop, arrows, Home, End, Enter', async ({ page }) => {
    await openExplore(page);
    await page.getByRole('radio', { name: 'Table', exact: true }).click();
    const rows = page.locator('[data-site-row]');
    await expect(rows).toHaveCount(SITES.length);
    // The default sort is site ascending (the table compares text naturally), so the DOM order is the id order.
    const ids = await rows.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-site-row')!));
    expect(ids).toEqual([...SITE_IDS].sort((a, b) => a.localeCompare(b, 'en', { numeric: true })));

    // One tab stop: Tab from the control before the table reaches the grid, and the next Tab leaves it. The seven
    // columns do not fit the centre column without scrolling sideways, so the DataTable's focusable scroll region
    // (its own Phase 4 tab stop, around the grid) comes first; the grid itself is a single stop after it.
    await page.getByRole('button', { name: 'Copy link' }).focus();
    await page.keyboard.press('Tab');
    if (!(await focusInGrid(page))) {
      await expect(page.getByRole('region', { name: 'Reference sites, scrollable' })).toBeFocused();
      await page.keyboard.press('Tab');
    }
    expect(await focusInGrid(page)).toBe(true);
    if ((await focusedRowId(page)) === null) await page.keyboard.press('ArrowDown');
    const start = await focusedRowId(page);
    expect(start).toBe(ids[0]);

    await page.keyboard.press('ArrowDown');
    expect(await focusedRowId(page)).toBe(ids[1]);
    await page.keyboard.press('ArrowDown');
    expect(await focusedRowId(page)).toBe(ids[2]);
    await page.keyboard.press('ArrowUp');
    expect(await focusedRowId(page)).toBe(ids[1]);

    await page.keyboard.press('End');
    expect(await focusedRowId(page)).toBe(ids[ids.length - 1]);
    await page.keyboard.press('Home');
    expect(await focusedRowId(page)).toBe(ids[0]);

    // Enter selects the focused row's site and focus stays where it is.
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(() => searchParam(page, 'site')).toBe(ids[1]);
    expect(searchParam(page, 'view')).toBe('table');
    expect(await focusedRowId(page)).toBe(ids[1]);
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toContainText(ids[1]!);

    // Space on the selected row toggles it off and clears the selection.
    await page.keyboard.press(' ');
    await expect.poll(() => searchParam(page, 'site')).toBeNull();
    expect(await focusedRowId(page)).toBe(ids[1]);

    // Tab leaves the table.
    await page.keyboard.press('Tab');
    expect(await focusInGrid(page)).toBe(false);
  });
});

test.describe('explore mark touch', () => {
  test.use({ hasTouch: true });

  test('marks: a tap selects and never shows the chip', async ({ page }) => {
    const pair = separatedPair(SITES, 9);
    await openExplore(page, `?${cameraQuery(pair.camera)}`);
    await requireWebGL2(page);

    const a = markOf(page, pair.a.site_id);
    await expect(a).toBeVisible();
    await a.tap();
    await expect.poll(() => searchParam(page, 'site')).toBe(pair.a.site_id);
    await page.waitForTimeout(500);
    await expect(page.locator('[data-label-chip]')).toBeHidden();
  });
});

/** The focus ring of the element that has focus: a drawn outline (never none, never zero wide). */
async function focusRing(page: Page): Promise<{ style: string; width: string; target: string }> {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement;
    const style = getComputedStyle(el);
    return {
      style: style.outlineStyle,
      width: style.outlineWidth,
      target: el.getAttribute('data-facet-row') ?? el.getAttribute('aria-label') ?? (el.textContent ?? '').trim().slice(0, 30),
    };
  });
}

async function expectRing(page: Page, what: string) {
  const ring = await focusRing(page);
  expect(ring.style, `${what} (${ring.target}) has a drawn outline`).not.toBe('none');
  expect(ring.width, `${what} (${ring.target}) outline width`).not.toBe('0px');
}

test.describe('skip links and filter rows (06-17, ATLAS-05, ATLAS-08)', () => {
  test('skip links are first and land on the Atlas and the Inspector; filter rows toggle with Space and Enter; the mode toggle takes arrows', async ({
    page,
  }) => {
    await openExplore(page);

    // 1. The first Tab is "Skip to Atlas"; Enter moves focus to the Atlas section. The second skip link reaches the Inspector.
    await page.keyboard.press('Tab');
    const toAtlas = page.getByRole('link', { name: 'Skip to Atlas' });
    await expect(toAtlas).toBeFocused();
    await expectRing(page, 'the first skip link');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('region', { name: 'Atlas' })).toBeFocused();
    await expectRing(page, 'the Atlas section');

    await toAtlas.focus();
    await page.keyboard.press('Tab');
    const toInspector = page.getByRole('link', { name: 'Skip to Inspector' });
    await expect(toInspector).toBeFocused();
    await expectRing(page, 'the second skip link');
    await page.keyboard.press('Enter');
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeFocused();
    await expectRing(page, 'the Inspector region');

    // 2. A Status row: Space toggles it (aria-pressed and the URL), Enter toggles it again. Focus stays on the row.
    const statusCard = page.locator('[data-facet="status"]');
    const [first, second] = [...new Set(SITES.map((site) => site.status))] as [string, string];
    const firstRow = page.locator(`[data-facet-row="status:${first}"]`);
    await firstRow.focus();
    await expect(firstRow).toBeFocused();
    await expectRing(page, 'a filter row');
    await page.keyboard.press('Space');
    await expect(firstRow).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => searchParam(page, 'status')).toBe(first);
    await expect(firstRow).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(firstRow).toHaveAttribute('aria-pressed', 'false');
    await expect.poll(() => searchParam(page, 'status')).toBeNull();
    await page.keyboard.press('Enter');
    await expect(firstRow).toHaveAttribute('aria-pressed', 'true');
    await expect.poll(() => searchParam(page, 'status')).toBe(first);

    // A second row, reached by Tab from the first: the same keys.
    const secondRow = page.locator(`[data-facet-row="status:${second}"]`);
    await secondRow.focus();
    await page.keyboard.press('Space');
    await expect(secondRow).toHaveAttribute('aria-pressed', 'true');

    // 3. Include / Exclude is one radio group: arrows move the selection and write the URL.
    const include = statusCard.getByRole('radio', { name: 'Include', exact: true });
    const exclude = statusCard.getByRole('radio', { name: 'Exclude', exact: true });
    await expect(include).toBeChecked();
    await include.focus();
    await expectRing(page, 'the Include toggle');
    // The Phase 4 toggle group is a roving-focus group: an arrow moves focus within it, Space or Enter chooses.
    await page.keyboard.press('ArrowRight');
    await expect(exclude).toBeFocused();
    await expectRing(page, 'the Exclude toggle');
    await expect(include).toBeChecked();
    expect(searchParam(page, 'status_x')).toBeNull();
    await page.keyboard.press('Space');
    await expect(exclude).toBeChecked();
    await expect.poll(() => searchParam(page, 'status_x')).toBe('1');
    await page.keyboard.press('ArrowLeft');
    await expect(include).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(include).toBeChecked();
    await expect.poll(() => searchParam(page, 'status_x')).toBeNull();

    // 4. A card header and the Clear filters button are reached and operated by keyboard too.
    const placeHeader = page.locator('[data-facet="place"]').getByRole('button', { name: 'Place' }).first();
    await placeHeader.focus();
    await expectRing(page, 'a card header');
    await expect(placeHeader).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Enter');
    await expect(placeHeader).toHaveAttribute('aria-expanded', 'false');
    const clear = page.getByRole('complementary', { name: 'Filters' }).getByRole('button', { name: 'Clear filters' });
    await clear.focus();
    await expectRing(page, 'Clear filters');
    await page.keyboard.press('Enter');
    await expect.poll(() => searchParam(page, 'status')).toBeNull();
    await expect(firstRow).toHaveAttribute('aria-pressed', 'false');
  });

  test('the Include / Exclude toggle is disabled with its reason until a value is chosen, and the reason is reachable by keyboard', async ({
    page,
  }) => {
    await openExplore(page);
    const statusCard = page.locator('[data-facet="status"]');
    const wrapper = statusCard.locator('[data-mode-disabled]');
    await expect(wrapper).toHaveCount(1);
    await expect(wrapper).toContainText('Choose a value first.');
    await wrapper.focus();
    await expect(wrapper).toBeFocused();
    await expectRing(page, 'the disabled-toggle reason');
  });
});

test.describe('sheets: focus return', () => {
  test.describe('inspector sheet', () => {
    test.use({ viewport: { width: 768, height: 1024 } });

    test('sheets: focus return (Inspector Full)', async ({ page }) => {
      await openExplore(page, '?site=ind_H1');
      const sheet = page.getByRole('complementary', { name: 'Inspector' });
      await expect(sheet).toHaveAttribute('data-snap', 'half');

      // The handle button opens Full from the keyboard; focus moves to the Inspector heading and Tab stays inside the dialog.
      const handle = sheet.getByRole('button', { name: 'Expand details', exact: true });
      await handle.focus();
      await page.keyboard.press('Enter');
      const dialog = page.getByRole('dialog');
      await expect(dialog).toBeVisible();
      await expect(dialog.getByTestId('site-id')).toBeFocused();
      for (let press = 0; press < 40; press += 1) {
        await page.keyboard.press('Tab');
        expect(await dialog.evaluate((node) => node.contains(document.activeElement)), `Tab ${press + 1} stays in the dialog`).toBe(true);
      }
      for (let press = 0; press < 5; press += 1) {
        await page.keyboard.press('Shift+Tab');
        expect(await dialog.evaluate((node) => node.contains(document.activeElement)), `Shift+Tab ${press + 1} stays in the dialog`).toBe(true);
      }

      // Escape closes Full to Half and focus returns to the handle button that opened it. The selection stays.
      await page.keyboard.press('Escape');
      await expect(dialog).toHaveCount(0);
      await expect(sheet).toHaveAttribute('data-snap', 'half');
      await expect(sheet.getByRole('button', { name: 'Expand details', exact: true })).toBeFocused();
      expect(searchParam(page, 'site')).toBe('ind_H1');
    });
  });

  test.describe('filters sheet', () => {
    test.use({ viewport: { width: 1100, height: 800 } });

    test('sheets: focus return (Filters)', async ({ page }) => {
      await openExplore(page);
      const button = page.getByRole('button', { name: 'Filters', exact: true });
      await button.focus();
      await page.keyboard.press('Enter');
      const sheet = page.getByRole('dialog', { name: 'Filters' });
      await expect(sheet).toBeVisible();

      // Escape closes it and focus returns to the Filters button.
      await page.keyboard.press('Escape');
      await expect(sheet).toHaveCount(0);
      await expect(button).toBeFocused();
    });
  });
});
