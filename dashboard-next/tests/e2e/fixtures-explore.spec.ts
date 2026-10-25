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
  label_original: string | null;
  label_assigned_by: string;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const ROOT = path.join(__dirname, '..', '..', '..');
const SITES = (JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as { sites: SiteRow[] }).sites;
const SELECTED = SITES.find((site) => site.site_id === 'ind_H1')!;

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
