import { test, expect } from '@playwright/test';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';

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
