import { test, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { openExplore, stubOsmTiles } from './support/explore';

/**
 * axe on /explore in each state at 1440 and 390 (06-17, ATLAS-08; UI-SPEC "Tests this spec defines").
 *
 * States: default, Table view, sound lens, a site selected, a cluster selected, the filters Sheet (390 only, the rail is
 * docked from 1280) and the mobile menu (390 only). Rules: wcag2a, wcag2aa and wcag22aa, which include colour-contrast. A
 * serious or critical violation fails the test, listing the rule id, impact and the first targets. Nothing is excluded:
 * the whole page is scanned, the attribution row included. Violations are fixed in the owning source file, never
 * suppressed here (T-06-17-01).
 *
 * What axe cannot see: canvas pixels (the spectrogram) have no text alternative checkable here. Phase 16 owns the full
 * text summaries for charts and canvases (backstop).
 */

const TAGS = ['wcag2a', 'wcag2aa', 'wcag22aa'];
const BAD_IMPACTS = new Set(['serious', 'critical']);

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  region: string;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const SITES = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as {
    sites: SiteRow[];
  }
).sites;
const RECORDED = new Set(
  (
    JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
      excerpts: { site_id: string }[];
    }
  ).excerpts.map((excerpt) => excerpt.site_id),
);
const slugOf = (region: string): string =>
  region
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** A recorded site, so the Bench and the Inspector's Site view are both drawn; and the place with the most sites. */
const RECORDED_SITE = SITES.filter((site) => RECORDED.has(site.site_id)).sort((a, b) => (a.site_id < b.site_id ? -1 : 1))[0]!;
const BIGGEST_PLACE = (() => {
  const counts = new Map<string, number>();
  for (const site of SITES) counts.set(slugOf(site.region), (counts.get(slugOf(site.region)) ?? 0) + 1);
  return [...counts.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]![0];
})();

async function seriousViolations(page: Page): Promise<string[]> {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  return results.violations
    .filter((violation) => BAD_IMPACTS.has(violation.impact ?? ''))
    .map((violation) => {
      const targets = violation.nodes
        .slice(0, 3)
        .map((node) => node.target.join(' '))
        .join(' | ');
      return `${violation.id} (${violation.impact}, ${violation.nodes.length} nodes): ${targets}`;
    });
}

/** Nothing is mid-transition or mid-flight, so colour-contrast reads settled colours. */
async function settled(page: Page): Promise<void> {
  await expect.poll(() => page.evaluate(() => document.getAnimations().length)).toBe(0);
}

/**
 * Open /explore on a state. A page opened on `?view=table` never builds a map, so it is opened without waiting for one;
 * every other state waits for the map the way the other explore specs do.
 */
async function openState(page: Page, query: string): Promise<void> {
  if (query.includes('view=table')) {
    await mockApi(page);
    await stubOsmTiles(page);
    await page.goto(`/explore/${query}`, { waitUntil: 'load' });
    await expect(page.getByRole('region', { name: 'Site table' })).toBeVisible();
    await expect(page.locator('[data-site-row]').first()).toBeVisible();
  } else {
    await openExplore(page, query);
  }
  await settled(page);
}

const WIDTHS = [
  { width: 1440, height: 900 },
  { width: 390, height: 844 },
] as const;

for (const size of WIDTHS) {
  test.describe(`axe on /explore at ${size.width}`, () => {
    test.use({ viewport: size });

    test('default', async ({ page }) => {
      await openState(page, '');
      expect(await seriousViolations(page)).toEqual([]);
    });

    test('Table view', async ({ page }) => {
      await openState(page, '?view=table');
      expect(await seriousViolations(page)).toEqual([]);
    });

    test('sound lens', async ({ page }) => {
      await openState(page, '?lens=sound');
      // The plot is drawn (the sound lens is not an empty frame).
      await expect(page.locator('[data-sound-plot]')).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test('site selected', async ({ page }) => {
      await openState(page, `?site=${RECORDED_SITE.site_id}`);
      await expect(page.getByText(RECORDED_SITE.site_id).first()).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });

    test('cluster selected', async ({ page }) => {
      await openState(page, `?cluster=${BIGGEST_PLACE}`);
      await expect(page.getByTestId('cluster-view')).toBeVisible();
      expect(await seriousViolations(page)).toEqual([]);
    });
  });
}

test.describe('axe on /explore at 390 only', () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test('filters Sheet', async ({ page }) => {
    await openState(page, '');
    await page.locator('[data-filters-button]').click();
    const sheet = page.getByRole('dialog', { name: 'Filters' });
    await expect(sheet).toBeVisible();
    await settled(page);
    expect(await seriousViolations(page)).toEqual([]);
  });

  test('mobile menu', async ({ page }) => {
    await openState(page, '');
    await page.getByRole('button', { name: 'Menu', exact: true }).click();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await expect(menu).toBeVisible();
    await settled(page);
    expect(await seriousViolations(page)).toEqual([]);
  });
});

test.describe('the gate is live', () => {
  test('axe finds a violation injected into the workspace, so a clean result above means something', async ({ page }) => {
    await openState(page, '');
    await page.evaluate(() => {
      const button = document.createElement('button');
      button.setAttribute('data-injected', '');
      document.body.appendChild(button);
    });
    const found = await seriousViolations(page);
    expect(found.filter((line) => line.startsWith('button-name'))).not.toEqual([]);
  });
});
