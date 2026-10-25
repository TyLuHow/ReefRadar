import { test, expect, type Locator, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { DIRECTION_NAMES, openSection, stateCell, surface } from './support/fixtures';

/**
 * The "Explore workspace" fixtures section (06-15): the real ExploreWorkspace in its embedded mode, in five cells, under the
 * direction switcher. Every expectation is read from the committed contract (contracts/bucket/v1/sites.json), never typed.
 *
 * The OSM tile host is stubbed by ensureMocked (support/fixtures.ts), so no spec here reaches tile.openstreetmap.org, and
 * afterEach fails on any API call the mock did not handle.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  location_label: string;
  label_original: string | null;
  label_assigned_by: string;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const ROOT = path.join(__dirname, '..', '..', '..');
const SITES = (JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as { sites: SiteRow[] }).sites;
const SELECTED = SITES.find((site) => site.site_id === 'ind_H1')!;
/** The place name the cluster view shows: the selected site's `location_label`. */
const SELECTED_PLACE = SELECTED.location_label;

const PRIMITIVE = 'explore-workspace';

function cell(page: Page, state: string): Locator {
  return stateCell(page, PRIMITIVE, state);
}

function inspectorOf(scope: Locator): Locator {
  return scope.getByRole('complementary', { name: 'Inspector' });
}

test.describe('explore workspace section', () => {
  test.use({ viewport: { width: 1440, height: 900 } });

  for (const direction of DIRECTION_NAMES) {
    test(`renders in ${direction}`, async ({ page }) => {
      test.setTimeout(90_000);
      await openSection(page, PRIMITIVE, { direction });
      await expect(surface(page)).toHaveAttribute('data-direction', direction);

      const placeSelected = cell(page, 'place-selected');
      const inspector = inspectorOf(placeSelected);
      await expect(inspector.getByTestId('site-id')).toContainText(SELECTED.site_id);
      await expect(inspector.getByText(SELECTED.label_original!, { exact: true })).toBeVisible();
      // The reference label names who assigned it; the same text is also the Why chip's name, so address the paragraph.
      await expect(inspector.getByRole('paragraph').filter({ hasText: `Assigned by ${SELECTED.label_assigned_by}` })).toBeVisible();
    });
  }

  test('each of the five cells renders its state', async ({ page }) => {
    test.setTimeout(90_000);
    await openSection(page, PRIMITIVE);

    // The cells open independent: the place cell is on the Atlas (not the table) and the sound cell is on the sound lens,
    // although the table and the sound cells share their URL keys (nuqs emits a write to every hook of a key).
    const place = cell(page, 'place-selected');
    await expect(place.getByRole('region', { name: 'Atlas', exact: true })).toBeVisible();
    await expect(place.getByRole('radio', { name: 'By place', exact: true })).toBeChecked();
    await expect(place.getByRole('region', { name: 'Site table', exact: true })).toHaveCount(0);

    // Sound lens: the always-on method line sits under the plot. The map and plot load their WebGL context first.
    const sound = cell(page, 'sound');
    await expect(sound.getByRole('radio', { name: 'By sound', exact: true })).toBeChecked();
    await expect(sound.locator('[data-method-line]')).toBeVisible({ timeout: 30_000 });
    await expect(inspectorOf(sound).getByTestId('site-id')).toContainText(SELECTED.site_id);

    // Table: the site table region of the workspace, with the same site selected.
    const table = cell(page, 'table');
    await expect(table.getByRole('region', { name: 'Site table' })).toBeVisible();
    await expect(inspectorOf(table).getByTestId('site-id')).toContainText(SELECTED.site_id);

    // Cluster: the Inspector's cluster view for the region of the selected site.
    const cluster = cell(page, 'cluster');
    await expect(inspectorOf(cluster).getByText('CLUSTER', { exact: true })).toBeVisible();
    await expect(inspectorOf(cluster).getByTestId('cluster-name')).toHaveText(SELECTED_PLACE);

    // Filters: the four cards of the rail inside the Filters sheet, with Healthy chosen.
    const filters = cell(page, 'filters');
    await expect(filters.getByRole('heading', { level: 3, name: 'Filters' })).toBeVisible();
    for (const title of ['Status and restoration stage', 'Place', 'Dataset', 'Evidence']) {
      await expect(filters.getByText(title, { exact: true }).first(), title).toBeVisible();
    }
    await expect(filters.locator('[data-facet-row="status:healthy"]')).toHaveAttribute('aria-pressed', 'true');
  });

  test('an embedded workspace has no h1 and no skip links; the page owns both', async ({ page }) => {
    test.setTimeout(90_000);
    await openSection(page, PRIMITIVE);
    const workspace = cell(page, 'place-selected');
    await expect(workspace.getByRole('heading', { level: 1 })).toHaveCount(0);
    await expect(workspace.getByRole('link', { name: 'Skip to Atlas' })).toHaveCount(0);
    await expect(workspace.getByRole('link', { name: 'Skip to Inspector' })).toHaveCount(0);
    await expect(workspace.getByRole('heading', { level: 2, name: 'Explore: reference sites' })).toHaveCount(1);
    // The page keeps exactly one h1.
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
  });
});
