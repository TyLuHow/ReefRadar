import { test, expect, type Page } from '@playwright/test';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import { openExplore } from './support/explore';

/**
 * The /listen type scale and layout tokens (07-07, UI-SPEC A-18 and A-19): inside [data-listen] the role
 * sizes map to 12, 16, 24 and 40 px and the compare well is 232 px; outside the scope every Phase 4 and
 * Phase 6 size is the one it shipped with (small 14, compare well 230). Computed styles only: no colour,
 * font or radius is asserted here.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

async function fontSizes(page: Page, selector: string): Promise<string[]> {
  return page.locator(selector).evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).fontSize));
}

test.describe('type scale', () => {
  test('on /listen the h1 computes to 40px and running text to 16px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await mockApi(page);
    await page.goto('/listen/', { waitUntil: 'load' });

    const featured = page.getByTestId('featured-player');
    const h1 = featured.getByRole('heading', { level: 1, name: 'Listen to real reef recordings.' });
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((node) => getComputedStyle(node).fontSize)).toBe('40px');

    // The featured caption is a text-small element: 16px in the scope.
    const caption = featured.locator('.text-small').first();
    await expect(caption).toBeVisible();
    expect(await caption.evaluate((node) => getComputedStyle(node).fontSize)).toBe('16px');

    // Every text-small and text-body element on the page is 16px; the large readout is 40px at desktop.
    for (const size of await fontSizes(page, '[data-listen] .text-small, [data-listen] .text-body')) expect(size).toBe('16px');
    const readout = featured.getByTestId('transport-readout').first();
    expect(await readout.evaluate((node) => getComputedStyle(node).fontSize)).toBe('40px');
  });

  test('on a phone the large Transport readout is 24px and the h1 stays 40px', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await mockApi(page);
    await page.goto('/listen/', { waitUntil: 'load' });

    const featured = page.getByTestId('featured-player');
    const h1 = featured.getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    expect(await h1.evaluate((node) => getComputedStyle(node).fontSize)).toBe('40px');
    const readout = featured.getByTestId('transport-readout').first();
    expect(await readout.evaluate((node) => getComputedStyle(node).fontSize)).toBe('24px');
  });

  test('on /explore a text-small element still computes to 14px', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openExplore(page);
    const sizes = await fontSizes(page, '.text-small');
    expect(sizes.length).toBeGreaterThan(0);
    for (const size of sizes) expect(size).toBe('14px');
  });
});
test.describe('layout tokens', () => {
  const token = (page: Page, name: string) =>
    page.evaluate((property) => {
      const root = document.querySelector('[data-surface="instrument"]');
      if (root === null) throw new Error('no instrument surface root');
      return getComputedStyle(root).getPropertyValue(property).trim();
    }, name);

  test('on /listen the ladder list is 360px and the compare well 232px', async ({ page }) => {
    await mockApi(page);
    await page.goto('/listen/', { waitUntil: 'load' });
    await expect(page.getByTestId('featured-player')).toBeVisible();
    expect(await token(page, '--size-ladder-list')).toBe('360px');
    expect(await token(page, '--size-well-compare')).toBe('232px');
  });

  test('on /explore the compare well stays 230px', async ({ page }) => {
    await openExplore(page);
    expect(await token(page, '--size-ladder-list')).toBe('360px');
    expect(await token(page, '--size-well-compare')).toBe('230px');
  });
});
