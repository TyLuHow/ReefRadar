import { test, expect } from '@playwright/test';
import { audioContextCount, audioContextState, delayClip, installAudioContextRecorder } from './support/audio';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';

/**
 * A press always counts (07-04, LISTEN-01 and LISTEN-09). The featured recording's request is held back for
 * 2.5 s; Play is enabled the whole time, no AudioContext exists before the press, and a press made while the
 * bytes are still on their way shows Loading and then plays by itself, with a running context.
 *
 * Headless Chromium has no listener, so this asserts the browser's AudioContext, never sound.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

test('listen: Play is enabled before the recording arrives; pressing it shows Loading, then plays by itself', async ({ page }) => {
  await mockApi(page);
  await installAudioContextRecorder(page);
  await delayClip(page, /ind_H1_20220830_120000\.wav$/, 2500);

  let arrived = false;
  page.on('response', (response) => {
    if (/ind_H1_20220830_120000\.wav$/.test(response.url())) arrived = true;
  });

  await page.goto('/listen/', { waitUntil: 'load' });
  const featured = page.getByTestId('featured-player');
  const transport = featured.locator('[data-transport-status]');
  const play = transport.getByRole('button', { name: 'Play', exact: true });

  // The recording is still on its way, yet Play is ready, and nothing has made an AudioContext.
  await expect(play).toBeEnabled();
  expect(arrived).toBe(false);
  await expect(transport).toHaveAttribute('data-transport-status', 'idle');
  expect(await audioContextCount(page)).toBe(0);

  await play.click();
  // The press created and resumed the context at once, while the bytes were still pending.
  await expect(transport).toHaveAttribute('data-transport-status', 'loading');
  expect(arrived).toBe(false);
  expect(await audioContextCount(page)).toBe(1);

  // Then it plays by itself, with no second press.
  await expect(transport).toHaveAttribute('data-transport-status', 'playing', { timeout: 15_000 });
  expect(await audioContextCount(page)).toBe(1);
  expect(await audioContextState(page, 0)).toBe('running');
});

test('listen: a browser that keeps the AudioContext suspended gets a notice a second later, and nothing starts', async ({ page }) => {
  await mockApi(page);
  await installAudioContextRecorder(page);
  await page.addInitScript(() => {
    // What a browser that blocks sound does: the context never leaves "suspended" and resume() never settles.
    Object.defineProperty(BaseAudioContext.prototype, 'state', { configurable: true, get: () => 'suspended' });
    AudioContext.prototype.resume = () => new Promise<void>(() => undefined);
  });
  await page.goto('/listen/', { waitUntil: 'load' });
  const featured = page.getByTestId('featured-player');
  const transport = featured.locator('[data-transport-status]');
  await expect(featured.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
  await expect(transport).toHaveAttribute('data-transport-status', 'idle');

  await transport.getByRole('button', { name: 'Play', exact: true }).click();
  const notice = featured.getByRole('status').filter({ hasText: 'Sound did not start.' });
  await expect(notice).toBeVisible({ timeout: 5000 });
  await expect(notice).toContainText('Press play again.');
  await expect(transport).toHaveAttribute('data-transport-status', 'idle');

  // The next press clears the notice (the browser blocks it again a second later, which is the same notice).
  await transport.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(transport).toHaveAttribute('data-transport-status', 'loading');
  await expect(notice).toHaveCount(0);
});
