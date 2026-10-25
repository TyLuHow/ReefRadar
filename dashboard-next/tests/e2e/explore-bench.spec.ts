import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { openExplore } from './support/explore';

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
});
