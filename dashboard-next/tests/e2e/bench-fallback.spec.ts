import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { removeWebAudio } from './support/audio';
import { openExplore } from './support/explore';

/**
 * The explore Bench in a browser with no Web Audio (07-22, LISTEN-09): the clip plays through a native
 * audio element, the spectrogram is still drawn, one line says what is off, and nothing plays by itself.
 * Headless Chromium has no listener, so this asserts the elements and their state, never what is heard.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const DATA = path.join(__dirname, '..', '..', 'src', 'data');
const MANIFEST = JSON.parse(fs.readFileSync(path.join(DATA, 'audio-manifest.json'), 'utf8')) as {
  excerpts: { site_id: string; url_path: string; surface?: string }[];
};
const HEALTHY = 'ind_H1';
const HEALTHY_PATH = MANIFEST.excerpts.find((excerpt) => excerpt.site_id === HEALTHY && excerpt.surface === undefined)!.url_path;

test('bench without Web Audio: the clip plays through a native player with its spectrogram, and nothing plays by itself', async ({ page }) => {
  await removeWebAudio(page);
  await openExplore(page, `?site=${HEALTHY}`);
  const bench = page.getByRole('region', { name: 'Listening bench' });

  // The spectrogram is still drawn.
  await expect(bench.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();

  // One native player for the committed clip, with its note.
  const native = bench.locator('audio[controls]');
  await expect(native).toHaveCount(1);
  await expect(native).toHaveAttribute('src', HEALTHY_PATH);
  await expect(native).toHaveAttribute('preload', 'none');
  await expect(native).toHaveAttribute('aria-label', `Play ${HEALTHY}`);
  await expect(bench.getByText('This browser has no Web Audio, so bands and level matching are off. The recording plays unfiltered, at its original level.')).toBeVisible();
  // The Web Audio Transport is not offered.
  await expect(bench.getByRole('group', { name: 'Playback', exact: true })).toHaveCount(0);

  // Nothing starts by itself.
  await page.waitForTimeout(3000);
  const playing = await page.evaluate(() => [...document.querySelectorAll('audio')].filter((element) => !element.paused).length);
  expect(playing).toBe(0);
});
