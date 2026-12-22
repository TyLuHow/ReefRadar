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

  test('rows set the differing date in semibold and each row carries its own source line', async ({ page }) => {
    await openExplore(page, `?site=${HEALTHY}&cmp=${HEALTHY},${OTHER_COUNTRY}`);
    const bench = page.getByRole('region', { name: 'Listening bench' });
    await bench.getByRole('button', { name: `Compare ${HEALTHY} and ${OTHER_COUNTRY}`, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare recordings' });
    await expect(dialog.locator('[data-compare-row]')).toHaveCount(2);

    for (const [slot, id, date] of [
      ['A', HEALTHY, '2022-08-30'],
      ['B', OTHER_COUNTRY, '2023-02-08'],
    ] as const) {
      const row = dialog.locator(`[data-compare-row][data-slot="${slot}"]`);
      // The date differs, so it is set in semibold (weight, not colour); the time of day is the same, so it is not.
      const line = row.locator('[data-recorded-line]');
      await expect(line.locator('.font-semibold')).toHaveText([date]);
      await expect(line).toContainText(`${date} 12:00 on the recorder clock, timezone unverified`);
      expect(await line.locator('.font-semibold').evaluate((node) => Number(getComputedStyle(node).fontWeight))).toBeGreaterThanOrEqual(600);
      // The row's own source line sits under its well.
      await expect(row.locator('[data-source-line]')).toHaveAttribute('data-site', id);
    }
  });

  test('the default trio shares one date and hour, and the block says only the sites differ', async ({ page }) => {
    const trio = ['ind_H1', 'ind_D1', 'ind_R1'];
    await openExplore(page, `?site=${trio[0]}&cmp=${trio.join(',')}`);
    const bench = page.getByRole('region', { name: 'Listening bench' });
    await bench.getByRole('button', { name: `Compare ${trio[0]}, ${trio[1]} and ${trio[2]}`, exact: true }).click();
    const dialog = page.getByRole('dialog', { name: 'Compare recordings' });
    await expect(dialog.locator('[data-compare-row]')).toHaveCount(3);
    const block = dialog.locator('[data-confounds]');
    await expect(block.locator('[data-confound="place"]')).toContainText(/^Same place group: South Sulawesi, Indonesia\. Different sites, up to [\d,.]+ (m|km) apart\.$/);
    await expect(block.locator('[data-confound="date"]')).toHaveText('Same date: 2022-08-30.');
    await expect(block.locator('[data-confound="time"]')).toHaveText('Same time of day: 12:00 on the recorder clock.');
    // One country: no timezone line.
    await expect(block.locator('[data-confound="timezone"]')).toHaveCount(0);
    await expect(block.locator('[data-confound="closing"]')).toBeVisible();
  });
});
