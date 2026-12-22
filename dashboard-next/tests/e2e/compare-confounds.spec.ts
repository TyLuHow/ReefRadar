import { test, expect } from '@playwright/test';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { openExplore } from './support/explore';

/**
 * The confounds block in the explore compare dialog (07-24, LISTEN-07): directly above the first row, always
 * visible, naming which of place, date, time of day and dataset differ between the compared recordings,
 * with every value computed from the audio manifest and the contract (never typed in the page).
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const HEALTHY = 'ind_H1';
const OTHER_COUNTRY = 'aus_H1';

test.describe('confounds block in the compare dialog', () => {
  test('a two-country comparison says place and date differ, and the time of day does not', async ({ page }) => {
    await openExplore(page, `?site=${HEALTHY}&cmp=${HEALTHY},${OTHER_COUNTRY}`);
    const bench = page.getByRole('region', { name: 'Listening bench' });
    await bench.getByRole('button', { name: `Compare ${HEALTHY} and ${OTHER_COUNTRY}`, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare recordings' });
    await expect(dialog.locator('[data-compare-row]')).toHaveCount(2);

    const block = dialog.locator('[data-confounds]');
    await expect(block).toBeVisible();
    await expect(block.getByRole('heading', { name: 'What differs between these recordings' })).toBeVisible();
    await expect(block).toHaveAttribute('role', 'status');
    await expect(block).toContainText('Place differs: A Indonesia, B Australia.');
    await expect(block).toContainText('Date differs: A 2022-08-30, B 2023-02-08.');
    await expect(block).toContainText('Same time of day: 12:00 on the recorder clock.');
    await expect(block).toContainText('Same dataset: MARRS.');
    await expect(block).toContainText('Recorder clocks may use different time zones, so the same clock time may not be the same time of day.');
    await expect(block).toContainText("Sound can differ for any of these reasons, not only the reef's condition.");

    // Directly above the first row: the block comes before the deck in the page.
    const above = await block.evaluate((node, selector) => {
      const row = document.querySelector(selector);
      return row !== null && Boolean(node.compareDocumentPosition(row) & Node.DOCUMENT_POSITION_FOLLOWING);
    }, '[data-compare-row]');
    expect(above).toBe(true);
  });
});
