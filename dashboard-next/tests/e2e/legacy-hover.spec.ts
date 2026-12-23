import { test, expect } from '@playwright/test';
import { mockApi, expectNoUnhandledApiCalls } from './support/mock-api';

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

/**
 * Hover probe for the unlayered legacy component classes against variant utilities (plan 04-01). An unlayered
 * rule beats any cascade layer, so a hover style on `.glass-button` can silently stop working, and screenshots
 * never hover. Values are the level-up's tokens (docs/level-up.md): --glass-border at rest, --glass-border-bright
 * under the pointer.
 */
test('a glass button brightens its border on hover', async ({ page }) => {
  await mockApi(page);
  await page.goto('/experience/', { waitUntil: 'load' });
  const button = page.getByRole('button', { name: 'Listen to Demo' });
  const border = () => button.evaluate((el) => getComputedStyle(el).borderTopColor);
  await expect.poll(border).toBe('rgb(43, 50, 64)');
  await button.hover();
  await expect.poll(border).toBe('rgb(122, 132, 146)');
});
