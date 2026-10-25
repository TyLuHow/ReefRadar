import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { hasWebGL2, openExplore, stubOsmTiles } from './support/explore';

/**
 * The honest states of /explore (06-17; UI-SPEC "States": loading, error, empty, populated).
 *
 * - loading: the sites artifact is held back; the workspace shows static skeletons and "Loading sites…", and nothing
 *   moves when the sites arrive (the landmarks keep their boxes, and the browser reports no layout shift);
 * - contract error: the sites artifact answers 503 (the client retries, then gives up); the Atlas says so with a Retry,
 *   the rail and the Inspector stay, and Retry brings the marks back once the artifact answers;
 * - tiles failed: the basemap tiles abort; one line says so, and the marks are still drawn;
 * - empty everywhere: filters that match nothing leave no empty frame in any region: each says so and offers the next step.
 *
 * Every figure is computed from the committed contract; nothing is typed. Every test installs mockApi and the tile stub
 * (or the aborting one), and afterEach asserts no API call went unmocked.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  region: string;
  status: string;
  reference_role: string;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as {
    sites: SiteRow[];
  }
).sites;

/** The sites artifact of contract v1, which the default pointer fixture serves. */
const SITES_ARTIFACT = /cloudfront\.net\/v1\/sites\.json/;
const CORS = { 'access-control-allow-origin': '*' };

const slugOf = (region: string): string =>
  region
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** A status that exists in the contract but that no location-only site has, so `status` + `evidence=location_only` matches nothing. */
const EMPTY_STATUS = (() => {
  const locationOnly = SITES.filter((site) => site.reference_role === 'location_only');
  const status = [...new Set(SITES.map((site) => site.status))]
    .sort()
    .find((candidate) => !locationOnly.some((site) => site.status === candidate));
  if (status === undefined) throw new Error('every status has a location-only site: no zero-match filter can be built');
  return status;
})();
const NO_MATCH_QUERY = `status=${EMPTY_STATUS}&evidence=location_only`;
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

async function requireWebGL2(page: Page) {
  const available = await hasWebGL2(page);
  if (process.env.CI) {
    expect(available, 'CI image must provide WebGL2 (software GL); the explore state tests may not be skipped in CI').toBe(true);
  } else {
    test.skip(!available, 'No WebGL2 in this browser: the real-render branch cannot run here.');
  }
}

/** The boxes of the regions that must not move when the sites arrive. */
async function landmarkBoxes(page: Page) {
  const boxes: Record<string, { x: number; y: number; width: number; height: number } | null> = {};
  const landmarks: Record<string, ReturnType<Page['locator']>> = {
    atlas: page.getByRole('region', { name: 'Atlas' }),
    inspector: page.getByRole('complementary', { name: 'Inspector' }),
    rail: page.getByRole('complementary', { name: 'Filters' }),
    atlasHeader: page.locator('[data-count-line]').locator('..'),
    bench: page.getByRole('region', { name: 'Listening bench' }),
  };
  for (const [name, locator] of Object.entries(landmarks)) boxes[name] = await locator.boundingBox();
  return boxes;
}

test.describe('loading', () => {
  test('static skeletons and "Loading sites…" while the sites are held back, then the marks with nothing moved', async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __layoutShift: number; __layoutShiftNodes: string[] };
      w.__layoutShift = 0;
      w.__layoutShiftNodes = [];
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as unknown as Array<{
          value: number;
          hadRecentInput: boolean;
          sources?: Array<{ node: Node | null }>;
        }>) {
          if (entry.hadRecentInput) continue;
          w.__layoutShift += entry.value;
          for (const source of entry.sources ?? []) {
            const node = source.node as HTMLElement | null;
            w.__layoutShiftNodes.push(node === null ? 'a removed node' : `${node.nodeName} "${(node.textContent ?? '').trim().slice(0, 40)}"`);
          }
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await mockApi(page);
    await stubOsmTiles(page);
    let release: () => void = () => undefined;
    const held = new Promise<void>((resolve) => {
      release = resolve;
    });
    // Held until the test releases it (with a ceiling, so a failed test cannot hang the worker).
    await page.route(SITES_ARTIFACT, async (route) => {
      await Promise.race([held, new Promise((resolve) => setTimeout(resolve, 20_000))]);
      await route.fallback();
    });
    await page.goto('/explore/', { waitUntil: 'load' });

    const atlas = page.getByRole('region', { name: 'Atlas' });
    await expect(atlas.getByText('Loading sites…')).toBeVisible();
    await expect(page.getByText('Loading filters…')).toBeVisible();
    // Skeletons, not a map: nothing is drawn yet.
    await expect(page.locator('[data-mark-layer]')).toHaveCount(0);
    const before = await landmarkBoxes(page);
    for (const [name, box] of Object.entries(before)) expect(box, `${name} is laid out while loading`).not.toBeNull();

    // Shifts before this point (the web fonts swapping in) are not the sites arriving: count from here.
    await page.evaluate(() => {
      const w = window as unknown as { __layoutShift: number; __layoutShiftNodes: string[] };
      w.__layoutShift = 0;
      w.__layoutShiftNodes = [];
    });
    release();
    await expect(atlas.getByText('Loading sites…')).toHaveCount(0);
    await expect(page.getByText('Loading filters…')).toHaveCount(0);
    await expect(page.locator('[data-count-line]')).toHaveText(plural(SITES.length, 'site', 'sites'));
    await requireWebGL2(page);
    await expect(page.locator('[data-mark-layer] button[data-mark]').first()).toBeVisible();

    // Nothing moved: every landmark has the box it had while loading.
    const after = await landmarkBoxes(page);
    for (const name of Object.keys(before)) expect(after[name], `${name} after the sites arrived`).toEqual(before[name]);
    // And the browser agrees: no layout-shift entry while the sites arrived (a moment is allowed for late entries).
    await page.waitForTimeout(500);
    const { shift, nodes } = await page.evaluate(() => {
      const w = window as unknown as { __layoutShift: number; __layoutShiftNodes: string[] };
      return { shift: w.__layoutShift, nodes: w.__layoutShiftNodes };
    });
    // The one residue is the contract chip's text growing from "Contract loading" to "Contract v1 · 54 sites" inside its
    // fixed, end-aligned box (about 0.0001); no control, region or box moves. A shift of a control (the View and Layout
    // toggles moved 77 px before the count line reserved its width: 0.0014) is far above this bound.
    expect(shift, `layout shift while the sites arrived, in: ${nodes.join(' | ')}`).toBeLessThan(0.0005);
    for (const node of nodes) expect(node, 'only the contract chip text may move').toContain('Contract v');
  });
});

test.describe('contract error', () => {
  test('"Sites could not be loaded." with a working Retry; the rail and the Inspector stay', async ({ page }) => {
    await mockApi(page);
    await stubOsmTiles(page);
    // A 5xx is retried by the contract client and then given up on; the artifact stays down until the test restores it.
    await page.route(SITES_ARTIFACT, (route) =>
      route.fulfill({ status: 503, headers: CORS, contentType: 'text/plain', body: 'unavailable' }),
    );
    await page.goto('/explore/', { waitUntil: 'load' });

    const atlas = page.getByRole('region', { name: 'Atlas' });
    await expect(atlas.getByText('Sites could not be loaded.')).toBeVisible({ timeout: 20_000 });
    await expect(atlas.getByText('Check your connection, then try again.')).toBeVisible();
    const retry = atlas.getByRole('button', { name: 'Retry' });
    await expect(retry).toBeVisible();

    // The rest of the workspace stays: the Inspector, the Atlas header, and the rail (not stuck on "Loading filters…").
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Copy link', exact: true })).toBeVisible();
    const rail = page.getByRole('complementary', { name: 'Filters' });
    await expect(rail).toBeVisible();
    await expect(rail.getByText('No sites to show.')).toBeVisible();
    await expect(page.getByText('Loading filters…')).toHaveCount(0);

    // The artifact comes back; Retry loads the sites and the marks.
    await page.unroute(SITES_ARTIFACT);
    await retry.click();
    await expect(page.locator('[data-count-line]')).toHaveText(plural(SITES.length, 'site', 'sites'), { timeout: 20_000 });
    await expect(atlas.getByText('Sites could not be loaded.')).toHaveCount(0);
    await expect(rail.getByText('No sites to show.')).toHaveCount(0);
    await expect(page.locator('[data-facet="status"]')).toBeVisible();
    await requireWebGL2(page);
    await expect(page.locator('[data-mark-layer] button[data-mark]').first()).toBeVisible();
  });
});

test.describe('tiles failed', () => {
  test('one line says so and the marks are still drawn', async ({ page }) => {
    await mockApi(page);
    await stubOsmTiles(page, 'abort');
    await page.goto('/explore/', { waitUntil: 'load' });
    await requireWebGL2(page);
    await expect(page.getByRole('region', { name: 'Atlas' })).toBeVisible();
    await expect(page.getByText('Map tiles could not be loaded. Sites are still shown.')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('[data-mark-layer] button[data-mark]').first()).toBeVisible();
    // The line is a status message, not an error screen: the header, the count and the Inspector are all still there.
    await expect(page.locator('[data-count-line]')).toHaveText(plural(SITES.length, 'site', 'sites'));
    await expect(page.getByRole('complementary', { name: 'Inspector' })).toBeVisible();
  });
});

test.describe('empty everywhere', () => {
  test('a filter that matches nothing leaves no empty frame: each region says so and offers the next step', async ({ page }) => {
    await openExplore(page, `?bench=1&${NO_MATCH_QUERY}`);
    await requireWebGL2(page);
    const total = SITES.length;
    await expect(page.locator('[data-count-line]')).toHaveText(`0 of ${plural(total, 'site', 'sites')}`);

    // Atlas, place lens: the message over the basemap, with the way out.
    const atlas = page.getByRole('region', { name: 'Atlas' });
    await expect(atlas.getByText('No sites match.')).toBeVisible();
    await expect(atlas.getByText('Clear the filters to see all sites.')).toBeVisible();
    await expect(atlas.getByRole('button', { name: 'Clear filters' })).toBeVisible();
    await expect(page.locator('[data-mark-layer] button[data-mark]')).toHaveCount(0);

    // Inspector Overview: zeros, not blanks, and the prompt.
    const lines = page.getByTestId('overview-lines').locator('p');
    await expect(lines).toHaveText([
      `${plural(0, 'acoustic reference', 'acoustic references')} · 0 location only`,
      '0 with a recording',
      `${plural(0, 'dataset', 'datasets')} · ${plural(0, 'place', 'places')}`,
    ]);
    await expect(page.getByText('Select a site or a cluster.')).toBeVisible();

    // Bench: nothing selected, and where to start.
    const bench = page.getByRole('region', { name: 'Listening bench' });
    await expect(bench.getByText('No recording selected.')).toBeVisible();
    await expect(bench.getByText('Choose a site to listen.')).toBeVisible();

    // Rail: the counts show zeros for the chosen values, and Clear filters is offered.
    await expect(page.getByRole('complementary', { name: 'Filters' }).getByRole('button', { name: 'Clear filters' })).toBeVisible();

    // Atlas, sound lens: the plot says so and the tray has nothing to list.
    await page.getByRole('radio', { name: 'By sound', exact: true }).click();
    await expect(page.locator('[data-sound-plot]').getByText('No sites match.')).toBeVisible();
    await expect(page.locator('[data-sound-plot]').getByRole('button', { name: 'Clear filters' })).toBeVisible();
    await expect(page.locator('[data-tray-heading]')).toHaveText(`No acoustic position: ${plural(0, 'site', 'sites')}`);
    await expect(page.locator('[data-tray]')).toContainText('Every site shown has an acoustic position.');

    // Table: the same message with the same way out; the way out works.
    await page.getByRole('radio', { name: 'Table', exact: true }).click();
    const table = page.getByRole('region', { name: 'Site table' });
    await expect(table.getByText('No sites match.')).toBeVisible();
    await expect(table.getByText('Clear the filters to see all sites.')).toBeVisible();
    await table.getByRole('button', { name: 'Clear filters' }).click();
    await expect(table.locator('[data-site-row]')).toHaveCount(total);
    expect(new URL(page.url()).searchParams.get('status')).toBeNull();
  });

  test('a cluster whose members the filters all hide says so and offers Clear filters', async ({ page }) => {
    // A place without any location-only site, filtered to location-only evidence: every member is hidden.
    const locationOnlyRegions = new Set(SITES.filter((site) => site.reference_role === 'location_only').map((site) => site.region));
    const region = [...new Set(SITES.map((site) => site.region))].sort().find((candidate) => !locationOnlyRegions.has(candidate))!;
    const members = SITES.filter((site) => site.region === region).length;
    await openExplore(page, `?cluster=${slugOf(region)}&evidence=location_only`);
    const view = page.getByTestId('cluster-view');
    await expect(view.getByText('No sites in this cluster match the filters.')).toBeVisible();
    await expect(view.getByTestId('cluster-footer')).toContainText(`Showing 0 of ${plural(members, 'site', 'sites')} in this cluster`);
    await expect(view.getByTestId('cluster-footer')).toContainText(`Filters hide ${plural(members, 'site', 'sites')}.`);
    await view.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('evidence')).toBeNull();
    await expect(view.locator('[data-testid="cluster-footer"]')).toContainText(`Showing ${members} of ${plural(members, 'site', 'sites')} in this cluster`);
  });

  test('populated: all five statuses and both reference roles appear in the full contract', async ({ page }) => {
    await openExplore(page);
    const statuses = [...new Set(SITES.map((site) => site.status))];
    expect(statuses.length).toBe(5);
    for (const status of statuses) {
      await expect(page.locator(`[data-facet-row="status:${status}"]`)).toBeVisible();
    }
    for (const role of ['acoustic_reference', 'location_only']) {
      expect(SITES.some((site) => site.reference_role === role), `the contract holds a ${role} site`).toBe(true);
    }
    // The Evidence card opens collapsed; open it to see its two groups of rows.
    await page.locator('[data-facet="evidence"]').getByRole('button', { name: 'Evidence' }).click();
    await expect(page.locator('[data-facet-row="evidence:acoustic_reference"]')).toBeVisible();
    await expect(page.locator('[data-facet-row="evidence:location_only"]')).toBeVisible();
  });
});
