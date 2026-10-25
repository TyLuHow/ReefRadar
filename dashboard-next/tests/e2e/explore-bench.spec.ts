import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { historyLength, openExplore, searchParam } from './support/explore';

/**
 * The Bench on /explore (06-12): the selected site's real, attributed clip drawn with the Phase 4
 * Spectrogram and Transport, honest empty states, a collapse state in the URL, and the compare set as
 * chips that open the Phase 4 CompareDeck in a dialog.
 *
 * Every id, path, DOI and licence is read from the committed audio manifest and citations file, never
 * typed here. Headless Chromium has no listener, so these specs assert readiness, "no autoplay" and the
 * transport state; what the clip sounds like is checked by ear (UI-SPEC manual review, "Audio output").
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface ManifestExcerpt {
  excerpt_id: string;
  site_id: string;
  url_path: string;
}

const DATA = path.join(__dirname, '..', '..', 'src', 'data');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(DATA, 'audio-manifest.json'), 'utf8')) as {
  dataset: { citation_id: string };
  excerpts: ManifestExcerpt[];
};
const CITATIONS = (
  JSON.parse(fs.readFileSync(path.join(DATA, 'citations.json'), 'utf8')) as {
    citations: Record<string, { doi: string | null; licence: string }>;
  }
).citations;

const excerptOf = (siteId: string): ManifestExcerpt => {
  const found = MANIFEST.excerpts.find((excerpt) => excerpt.site_id === siteId);
  if (found === undefined) throw new Error(`the audio manifest holds no excerpt for ${siteId}`);
  return found;
};

// tests/e2e -> tests -> dashboard-next -> repo root
const SITE_IDS = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as {
    sites: { site_id: string }[];
  }
).sites.map((site) => site.site_id);
/** A contract site the audio manifest holds no excerpt for. */
const UNRECORDED = SITE_IDS.find((id) => !MANIFEST.excerpts.some((excerpt) => excerpt.site_id === id))!;

const HEALTHY = 'ind_H1';
const CITATION = CITATIONS[MANIFEST.dataset.citation_id]!;

const benchOf = (page: import('@playwright/test').Page) => page.getByRole('region', { name: 'Listening bench' });

test.describe('bench', () => {
  test("bench: a recorded site's clip is drawn and attributed", async ({ page }) => {
    const audioRequests = new Set<string>();
    page.on('request', (request) => {
      const { pathname } = new URL(request.url());
      if (pathname.startsWith('/audio/')) audioRequests.add(pathname);
    });

    await openExplore(page, `?site=${HEALTHY}`);
    const bench = benchOf(page);
    await expect(bench.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();

    // Ready to play, and nothing started by itself.
    const transport = bench.getByRole('group', { name: 'Playback', exact: true });
    await expect(transport).toHaveAttribute('data-transport-status', 'idle');
    const play = transport.getByRole('button', { name: 'Play', exact: true });
    await expect(play).toBeEnabled();
    await page.waitForTimeout(1200);
    await expect(transport).toHaveAttribute('data-transport-status', 'idle');
    await expect(transport.getByRole('button', { name: 'Pause', exact: true })).toHaveCount(0);

    // The attribution carries the dataset DOI and the licence, from citations.json.
    const attribution = bench.getByTestId('bench-attribution');
    await expect(attribution).toContainText('Audio: ');
    await expect(attribution).toContainText(`https://doi.org/${CITATION.doi}`);
    await expect(attribution).toContainText(CITATION.licence);

    // The only audio that was requested is the selected site's committed excerpt.
    expect([...audioRequests]).toEqual([excerptOf(HEALTHY).url_path]);
  });

  test('bench: collapsing writes bench=0 with no new history entry, and expanding writes bench=1', async ({ page }) => {
    await openExplore(page, `?site=${HEALTHY}`);
    const bench = benchOf(page);
    await expect(bench.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
    const before = await historyLength(page);

    await bench.getByRole('button', { name: 'Collapse bench' }).click();
    await expect.poll(() => searchParam(page, 'bench')).toBe('0');
    await expect(bench.getByRole('button', { name: 'Expand bench' })).toHaveAttribute('aria-expanded', 'false');
    await expect(bench.getByTestId('bench-body')).toHaveCount(0);
    // The header stays: the id and its status word.
    await expect(bench.getByTestId('bench-site-id')).toHaveText(HEALTHY);

    await bench.getByRole('button', { name: 'Expand bench' }).click();
    await expect.poll(() => searchParam(page, 'bench')).toBe('1');
    await expect(bench.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
    expect(await historyLength(page)).toBe(before);
  });

  test('bench: with nothing selected it says so and where to start', async ({ page }) => {
    await openExplore(page, '?bench=1');
    const bench = benchOf(page);
    await expect(bench.getByText('No recording selected.')).toBeVisible();
    await expect(bench.getByText('Choose a site to listen.')).toBeVisible();
  });

  test('bench: a site with no clip says so and points to the Inspector, with no Transport and no well', async ({ page }) => {
    await openExplore(page, `?bench=1&site=${UNRECORDED}`);
    const bench = benchOf(page);
    await expect(bench.getByText(`No recording available for ${UNRECORDED}.`)).toBeVisible();
    await expect(bench.getByText('Its reference label and sources are shown in the Inspector.')).toBeVisible();
    await expect(bench.getByRole('group', { name: 'Playback', exact: true })).toHaveCount(0);
    await expect(bench.locator('[data-spectrogram]')).toHaveCount(0);
  });

  test('bench: a site without a recording leaves the strip collapsed until it is expanded', async ({ page }) => {
    await openExplore(page, `?site=${UNRECORDED}`);
    const bench = benchOf(page);
    await expect(bench.getByRole('button', { name: 'Expand bench' })).toHaveAttribute('aria-expanded', 'false');
    await expect(bench.getByTestId('bench-site-id')).toHaveText(UNRECORDED);
    await expect(bench.getByTestId('bench-body')).toHaveCount(0);
  });
});
