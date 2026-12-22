import { test, expect } from '@playwright/test';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { removeWebAudio } from './support/audio';

/**
 * Band isolation on /listen (07-01, LISTEN-04): the featured real clip plays through the Web Audio engine,
 * and the section's `data-playing-band` reports what the ENGINE says it is applying: "all" for the
 * unfiltered recording (both bands on) and "2000-7000" for the High band alone (the 2 to 7 kHz edges of the
 * one band table). Headless Chromium has no listener, so this asserts engine state, never sound; what the
 * band sounds like is checked by ear (UI-SPEC manual review, "Audio output").
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

test('listen: pressing Play, then keeping only High, plays the 2 to 7 kHz band; both bands is the unfiltered recording', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });

  const featured = page.getByTestId('featured-player');
  await expect(featured.getByRole('heading', { level: 1, name: 'Listen to real reef recordings.' })).toBeVisible();
  await expect(featured.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();

  // Ready, and nothing started by itself.
  const transport = featured.locator('[data-transport-status]');
  await expect(transport).toHaveAttribute('data-transport-status', 'idle');
  const play = transport.getByRole('button', { name: 'Play', exact: true });
  await expect(play).toBeEnabled();
  await expect(featured).toHaveAttribute('data-playing-band', 'all');

  await play.click();
  await expect(transport).toHaveAttribute('data-transport-status', 'playing');
  await expect(featured).toHaveAttribute('data-playing-band', 'all');

  // Keep only High: press Low off.
  const bands = featured.getByRole('toolbar', { name: 'Frequency bands to play' });
  await bands.getByRole('button', { name: /^Low/ }).click();
  await expect(featured).toHaveAttribute('data-playing-band', '2000-7000');
  await expect(transport).toHaveAttribute('data-transport-status', 'playing');

  // Both bands again: the unfiltered recording.
  await bands.getByRole('button', { name: /^Low/ }).click();
  await expect(featured).toHaveAttribute('data-playing-band', 'all');
  await expect(transport).toHaveAttribute('data-transport-status', 'playing');
});

test('listen: the playing line says what is playing, the overlay dims the rest, the last band cannot be turned off, and the notes name the region', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });

  const featured = page.getByTestId('featured-player');
  await expect(featured.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
  const line = featured.getByTestId('band-playing-line');
  const bands = featured.getByRole('toolbar', { name: 'Frequency bands to play' });
  const well = featured.locator('[data-well]');

  // Both bands on: the whole recording, the ranges in the right units, hairlines, no overlay.
  await expect(line).toHaveText('Playing the whole recording (both bands on).');
  await expect(bands.getByRole('button', { name: 'Low, 50 to 800 Hz' })).toHaveAttribute('aria-pressed', 'true');
  await expect(bands.getByRole('button', { name: 'High, 2 to 7 kHz' })).toHaveAttribute('aria-pressed', 'true');
  await expect(well.locator('[data-band-edge]')).toHaveCount(4);
  await expect(well.locator('[data-playing-range]')).toHaveCount(0);
  await expect(featured.getByTestId('band-citation')).toHaveText('Bands from Lamont et al. 2021 and Williams et al. 2022.');
  await expect(featured.getByTestId('band-citation').getByRole('link')).toHaveCount(2);
  // The Phase 4 default line is not used here, and no level note appears on a single clip.
  await expect(featured.getByText('Playing the selected bands. At least one band stays on.')).toHaveCount(0);
  await expect(featured.getByTestId('band-level-note')).toHaveCount(0);

  // Press Low off: High alone, the Low range and everything above 7 kHz are dimmed, the address gains bands=high (replace).
  const historyBefore = await page.evaluate(() => window.history.length);
  await bands.getByRole('button', { name: 'Low, 50 to 800 Hz' }).click();
  await expect(line).toHaveText('Playing High, 2 to 7 kHz only.');
  await expect(well.locator('[data-playing-range="below"]')).toHaveCount(1);
  await expect(well.locator('[data-playing-range="above"]')).toHaveCount(1);
  await expect(featured.locator('[data-caption]')).toContainText('Dimmed frequencies are not playing.');
  await expect(page).toHaveURL(/[?&]bands=high(&|$)/);
  expect(await page.evaluate(() => window.history.length)).toBe(historyBefore);

  // The overlay covers the right frequencies: 0 to 2 kHz below and 7 to 8 kHz above, inside the well's own box.
  const heights = await well.evaluate((element) => {
    const box = element.getBoundingClientRect().height;
    const read = (name: string) => (element.querySelector(`[data-playing-range="${name}"]`) as HTMLElement).getBoundingClientRect().height / box;
    return { below: read('below'), above: read('above') };
  });
  expect(heights.below).toBeCloseTo(2000 / 8000, 2);
  expect(heights.above).toBeCloseTo(1000 / 8000, 2);

  // The last band cannot be turned off: it stays pressed and the live region says so.
  const high = bands.getByRole('button', { name: 'High, 2 to 7 kHz' });
  await high.click();
  await expect(high).toHaveAttribute('aria-pressed', 'true');
  await expect(featured.locator('[data-live-region="band-refusal"]')).toHaveText('At least one band stays on.');
  await expect(line).toHaveText('Playing High, 2 to 7 kHz only.');

  // Low alone through the keyboard reads the other way.
  await bands.getByRole('button', { name: 'Low, 50 to 800 Hz' }).click();
  await high.focus();
  await page.keyboard.press('Space');
  await expect(line).toHaveText('Playing Low, 50 to 800 Hz only.');
  await expect(page).toHaveURL(/[?&]bands=low(&|$)/);

  // The disclosure holds the region's notes, the gap sentence and the cannot-show line.
  const notes = featured.getByTestId('band-notes');
  await expect(notes.getByTestId('region-notes')).toBeHidden();
  await notes.getByText('What published studies report in each band').click();
  await expect(notes.getByTestId('band-gap')).toHaveText('Both bands on plays everything, including 800 Hz to 2 kHz, which neither band covers.');
  const region = notes.getByTestId('region-notes');
  await expect(region).toBeVisible();
  await expect(region.getByText('In published studies of reefs in this region, sound in this band has been attributed to').first()).toBeVisible();
  await expect(region.getByTestId('region-cannot-show')).toHaveText('The recording itself cannot show which animal made a sound.');
  await expect(region.getByRole('heading', { name: 'Low, 50 to 800 Hz' })).toBeVisible();
  await expect(region.getByRole('heading', { name: 'High, 2 to 7 kHz' })).toBeVisible();
});

test('listen: without Web Audio a native player and one line replace the band controls and the overlay, and the spectrogram still draws', async ({ page }) => {
  await removeWebAudio(page);
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });

  const featured = page.getByTestId('featured-player');
  await expect(featured.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
  const native = featured.locator('audio[controls]');
  await expect(native).toHaveCount(1);
  await expect(native).toHaveAttribute('preload', 'none');
  await expect(native).toHaveAttribute('src', /^\/audio\//);
  await expect(featured.getByTestId('listen-no-web-audio')).toHaveText(
    'This browser has no Web Audio, so bands and level matching are off. The recording plays unfiltered, at its original level.',
  );
  await expect(featured.getByTestId('band-controls')).toHaveCount(0);
  await expect(featured.locator('[data-playing-range]')).toHaveCount(0);
  await expect(featured.locator('[data-band-edge]')).toHaveCount(0);

  await page.waitForTimeout(1500);
  const playing = await page.evaluate(() => [...document.querySelectorAll('audio')].filter((element) => !element.paused).length);
  expect(playing).toBe(0);
});
