import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';

/**
 * The /listen address as the page's state (07-23, LISTEN-04, LISTEN-05, LISTEN-06). A link names the clip and
 * the bands it shows; a bad id is dropped from the address and said in words. Every test opens the address
 * in a fresh browser context (Playwright's default), so what is restored is what the address carries.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const D1 = 'ind_D1_20220830_120000';
const H1 = 'ind_H1_20220830_120000';
const N1 = 'ind_N1_20220907_120000';

/** Every committed excerpt, from the bundled manifest: the list shows one option for each. */
const EXCERPTS = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
    excerpts: { excerpt_id: string; surface?: string }[];
  }
).excerpts;

function query(page: Page): URLSearchParams {
  return new URL(page.url()).searchParams;
}

test('listen url: a bare site id and the bands key load that clip with High alone, and the address names the excerpt', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/?clip=ind_D1&bands=high', { waitUntil: 'load' });

  const featured = page.getByTestId('featured-player');
  await expect(featured.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();

  const line = page.getByTestId('featured-facts').locator('[data-source-line]');
  await expect(line).toHaveAttribute('data-site', 'ind_D1');
  await expect(line).toContainText('recorded 2022-08-30 12:00');

  // High alone is pressed, Low is not, and the engine plays the cited High edges.
  const bands = featured.getByRole('toolbar', { name: 'Frequency bands to play' });
  await expect(bands.getByRole('button', { name: /^High/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(bands.getByRole('button', { name: /^Low/ })).toHaveAttribute('aria-pressed', 'false');

  // The bare site id was rewritten once to the excerpt id; the bands key stayed.
  await expect.poll(() => query(page).get('clip')).toBe(D1);
  expect(query(page).get('bands')).toBe('high');
  await expect(page.getByTestId('listen-notice')).toHaveCount(0);
});

test('listen url: an id with no recording is dropped from the address and reported as text', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/?clip=nope', { waitUntil: 'load' });

  const notice = page.getByTestId('listen-notice');
  await expect(notice).toHaveText('No recording with the id “nope”.');
  await expect(notice).toHaveAttribute('role', 'status');
  await expect.poll(() => query(page).has('clip')).toBe(false);

  // The featured clip falls back to the default and still plays from its source line.
  await expect(page.getByTestId('featured-facts').locator('[data-source-line]')).toHaveAttribute('data-site', 'ind_H1');
});

test('listen url: a value that looks like markup is shown as text, truncated, never as HTML', async ({ page }) => {
  await mockApi(page);
  const hostile = '<img src=x onerror=alert(1)>' + 'a'.repeat(60);
  await page.goto(`/listen/?clip=${encodeURIComponent(hostile)}`, { waitUntil: 'load' });

  const notice = page.getByTestId('listen-notice');
  await expect(notice).toContainText('No recording with the id “<img src=x onerror=alert(1)>');
  await expect(notice).toContainText('...');
  await expect(notice.locator('img')).toHaveCount(0);
});

test('listen url: a copied address opened in a fresh context restores clip, comparison set, listened clip, rung and bands', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/?clip=ind_D1&bands=high&rung=healthy&listen=b&cmp=ind_H1,ind_N1&cv=1', { waitUntil: 'load' });
  await expect(page.getByTestId('featured-facts').locator('[data-source-line]')).toHaveAttribute('data-site', 'ind_D1');

  // The bare site ids became excerpt ids with one replace; every other key, and the contract pin, stayed.
  await expect.poll(() => query(page).get('clip')).toBe(D1);
  await expect.poll(() => query(page).get('cmp')).toBe(`${H1},${N1}`);
  expect(query(page).get('listen')).toBe('b');
  expect(query(page).get('rung')).toBe('healthy');
  expect(query(page).get('bands')).toBe('high');
  expect(query(page).get('cv')).toBe('1');

  // The cleaned address, copied into a second fresh context, restores the same state and is already clean.
  const copied = page.url();
  const second = await page.context().browser()!.newContext();
  const other = await second.newPage();
  await mockApi(other);
  await other.goto(copied, { waitUntil: 'load' });
  await expect(other.getByTestId('featured-facts').locator('[data-source-line]')).toHaveAttribute('data-site', 'ind_D1');
  const bands = other.getByTestId('featured-player').getByRole('toolbar', { name: 'Frequency bands to play' });
  await expect(bands.getByRole('button', { name: /^High/ })).toHaveAttribute('aria-pressed', 'true');
  const restored = new URL(other.url()).searchParams;
  expect([...restored.entries()].sort()).toEqual([...query(page).entries()].sort());
  await second.close();
});

test('listen url: Choose a recording lists every committed excerpt, one option each, ladder clips marked', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });
  const list = page.getByRole('listbox', { name: 'Choose a recording' });
  await expect(list.getByRole('option')).toHaveCount(EXCERPTS.length);
  await expect(list.getByText('Ladder clip', { exact: true })).toHaveCount(EXCERPTS.filter((excerpt) => excerpt.surface === 'ladder').length);
  // The clip in the player is the selected option.
  await expect(list.getByRole('option', { selected: true })).toHaveCount(1);
  await expect(list.getByRole('option', { selected: true })).toContainText('ind_H1');
});

test('listen url: choosing a recording pushes one history entry, loads the clip, and Back restores the previous one', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });
  const line = page.getByTestId('featured-facts').locator('[data-source-line]');
  await expect(line).toHaveAttribute('data-site', 'ind_H1');
  const before = await page.evaluate(() => window.history.length);

  await page.getByRole('listbox', { name: 'Choose a recording' }).getByRole('option', { name: /ind_D1.*2022-08-30/ }).click();
  await expect(line).toHaveAttribute('data-site', 'ind_D1');
  await expect.poll(() => query(page).get('clip')).toBe(D1);
  expect(await page.evaluate(() => window.history.length)).toBe(before + 1);
  // Nothing was playing, so nothing is announced and nothing starts by itself.
  await expect(page.locator('[data-live-region="clip-changed"]')).toHaveText('');
  await expect(page.getByTestId('featured-player').locator('[data-transport-status]')).toHaveAttribute('data-transport-status', 'idle');

  await page.goBack();
  await expect(line).toHaveAttribute('data-site', 'ind_H1');
  await expect.poll(() => query(page).has('clip')).toBe(false);
});

test('listen url: choosing a recording while one plays stops it and says so', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });
  const featured = page.getByTestId('featured-player');
  await expect(featured.locator('[data-spectrogram][data-ready="true"]')).toBeVisible();
  const transport = featured.locator('[data-transport-status]');
  await transport.getByRole('button', { name: 'Play', exact: true }).click();
  await expect(transport).toHaveAttribute('data-transport-status', 'playing');

  await page.getByRole('listbox', { name: 'Choose a recording' }).getByRole('option', { name: /ind_D1.*2022-08-30/ }).click();
  await expect(page.locator('[data-live-region="clip-changed"]')).toHaveText(`Playback stopped. Clip changed to ${D1}.`);
  await expect(page.getByTestId('featured-facts').locator('[data-source-line]')).toHaveAttribute('data-site', 'ind_D1');
  await expect(transport).not.toHaveAttribute('data-transport-status', 'playing');
});
