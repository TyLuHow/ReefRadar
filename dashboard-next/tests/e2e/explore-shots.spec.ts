import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { openExplore, stubOsmTiles } from './support/explore';
import { openSection, settleFrames, stateCell } from './support/fixtures';
import {
  EXPLORE_ALTERNATE_SHOTS,
  EXPLORE_ATLAS_SHOTS,
  expectedExploreBaselineFiles,
  type ExploreState,
  type ShotSite,
} from './support/explore-shots';

/**
 * Screenshot visual regression of the Explore workspace (06-16, ATLAS-01 and ATLAS-08).
 *
 * Runs only in the explore-shots Playwright project, and only produces comparable images inside the official
 * Playwright Docker image (CI, Linux), so it self-skips unless PW_VISUAL=1. Its baselines live in their own directory
 * and are produced only by the CI update_snapshots dispatch (plan 06-18), never locally: the web fonts are
 * deterministic only in that pinned image. The 33 legacy baselines (visual.spec.ts) and the fixtures baselines
 * (fixtures.spec.ts) are not touched here.
 *
 * The baselines are committed (06-18). In CI the gate fails closed: a missing PW_VISUAL or a baseline set that is not
 * complete fails every test instead of skipping it, so the gate can never silently turn into a no-op; the dispatch
 * update path (PW_UPDATE=1) is how baselines are written. Locally it still skips.
 *
 * Two sets:
 *  - Atlas: /explore at 1440, 1024, 768 and 390 in five states (place lens with a site selected, sound lens, Table
 *    view, a cluster selected, a filter result with no sites). The URL of every state is computed from the contract
 *    sites and carries an explicit camera.
 *  - Alternate directions: the five cells of the explore-workspace fixtures section (06-15) in Nocturne and Poster at
 *    1440 and 390. /explore ships Atlas only, so these are the owner's design-alternatives review set.
 *
 * Determinism, per capture:
 *  - Tiles: every OSM tile request is answered with a transparent PNG (openExplore and openSection stub the host), and
 *    no API call is unmocked (afterEach).
 *  - Canvas: the MapLibre canvas is hidden by stylesheet (support/explore-shots.css), not masked: a mask would also hide
 *    the marks the workspace draws over the map. The marks, controls and panels are captured over the ground colour.
 *  - Camera: every URL names lat, lng and z, so no capture depends on a fit the map computes at its own size.
 *  - Motion: the project emulates prefers-reduced-motion and toHaveScreenshot freezes any remaining CSS animation.
 *  - Readiness: web fonts, every [data-ready] well drawn, no aria-busy, and two animation frames.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const SNAPSHOT_DIR = path.join(__dirname, 'explore-shots.spec.ts-snapshots');
const STYLE_PATH = path.join(__dirname, 'support', 'explore-shots.css');

// tests/e2e -> tests -> dashboard-next -> repo root. mockApi serves contract v1 by default: the same sites as v2.
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: ShotSite[] }).sites;

/** The baselines the spec expects (the same names the baseline-set guard of 06-18 checks) that are not in the directory. */
function missingBaselines(): string[] {
  const present = new Set(fs.existsSync(SNAPSHOT_DIR) ? fs.readdirSync(SNAPSHOT_DIR) : []);
  return expectedExploreBaselineFiles().filter((file) => !present.has(file));
}

// In CI the gate must never silently turn into a no-op: a deleted or incomplete baseline directory would otherwise
// skip every test and leave CI green with zero visual verification. Locally it still skips.
const FAIL_WITHOUT_BASELINES = process.env.CI === 'true' || process.env.CI === '1';

/** Skip unless this is the pinned visual run; in CI fail instead of skipping (except on the dispatch update path). */
function gate(): void {
  const updating = process.env.PW_UPDATE === '1';
  if (process.env.PW_VISUAL !== '1') {
    if (FAIL_WITHOUT_BASELINES && !updating) {
      throw new Error('The explore-shots project needs PW_VISUAL=1 in CI: skipping would leave CI green with zero visual verification.');
    }
    test.skip(true, 'Visual regression only runs with PW_VISUAL=1 (Docker-pinned Linux CI).');
  }
  if (updating) return;
  const missing = missingBaselines();
  if (missing.length > 0) {
    if (FAIL_WITHOUT_BASELINES) {
      throw new Error(
        `PW_VISUAL=1 in CI but ${missing.length} of ${expectedExploreBaselineFiles().length} explore baselines are missing from ` +
          `tests/e2e/explore-shots.spec.ts-snapshots (first: ${missing[0]}). Regenerate them with the update_snapshots workflow input.`,
      );
    }
    test.skip(true, 'No complete set of explore baselines yet; generate them with the update_snapshots dispatch.');
  }
}

interface MapWindow {
  __exploreMap?: { isMoving?: () => boolean };
}

/** The workspace is idle: fonts, wells, busy markers, a map that has stopped moving, and two frames. */
async function settle(page: Page, scope = page.locator('body')): Promise<void> {
  await page.evaluate(() => document.fonts.ready);
  await expect(scope.locator('[data-ready="false"]')).toHaveCount(0);
  await expect(scope.locator('[aria-busy="true"]')).toHaveCount(0);
  await page.waitForFunction(() => {
    const map = (window as unknown as MapWindow).__exploreMap;
    return map === undefined || map.isMoving === undefined || !map.isMoving();
  });
  await settleFrames(page);
}

/**
 * Open /explore on a state. openExplore waits for the Atlas and its map; a page opened on `?view=table` builds neither,
 * so that state installs the same mocks and waits for the table instead.
 */
async function openState(page: Page, state: ExploreState): Promise<void> {
  const query = state.query(SITES);
  if (state.atlas) {
    await openExplore(page, query);
    return;
  }
  await mockApi(page);
  await stubOsmTiles(page);
  await page.goto(`/explore/${query}`, { waitUntil: 'load' });
  await expect(page.getByRole('region', { name: 'Site table' })).toBeVisible();
}

test.describe('atlas, /explore in five states at four widths', () => {
  for (const shot of EXPLORE_ATLAS_SHOTS) {
    test(`${shot.state.id} @ ${shot.width.label}`, async ({ page }) => {
      gate();
      await page.setViewportSize({ width: shot.width.width, height: shot.width.height });
      await openState(page, shot.state);
      await settle(page);
      await expect(page).toHaveScreenshot(shot.name, { stylePath: STYLE_PATH, animations: 'disabled' });
    });
  }
});

test.describe('nocturne and poster, the explore-workspace cells at 1440 and 390', () => {
  for (const shot of EXPLORE_ALTERNATE_SHOTS) {
    test(`${shot.cell} ${shot.direction} @ ${shot.width.label}`, async ({ page }) => {
      gate();
      await page.setViewportSize({ width: shot.width.width, height: shot.width.height });
      await openSection(page, 'explore-workspace', { direction: shot.direction });
      const cell = stateCell(page, 'explore-workspace', shot.cell);
      await expect(cell).toHaveCount(1);
      await settle(page, cell);
      await expect(cell).toHaveScreenshot(shot.name, { stylePath: STYLE_PATH, animations: 'disabled' });
    });
  }
});
