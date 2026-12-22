import { test, expect, type Page } from '@playwright/test';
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
