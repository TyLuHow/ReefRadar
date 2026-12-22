import { test, expect } from '@playwright/test';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';

/**
 * The featured clip's facts (07-08, LISTEN-02 and LISTEN-08): under the well, one source line with the five
 * facts in a fixed order, built from the bundled manifest and citations (no API), and a reference-label
 * cluster that says whose label the status is.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

test('listen: the featured source line shows site, dataset, recording time, DOI and licence', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });

  const line = page.getByTestId('featured-facts').locator('[data-source-line]');
  await expect(line).toBeVisible();
  await expect(line).toHaveAttribute('data-site', 'ind_H1');
  await expect(line).toContainText('ind_H1');
  await expect(line).toContainText('MARRS');
  await expect(line).toContainText('recorded 2022-08-30 12:00 on the recorder clock (timezone unverified)');
  await expect(line).toContainText('DOI 10.5522/04/29958062');
  await expect(line).toContainText('CC BY 4.0');

  // The fixed order, read off the sentence itself.
  const text = (await line.textContent()) ?? '';
  const order = ['ind_H1', 'MARRS', 'recorded 2022-08-30 12:00', 'DOI 10.5522/04/29958062', 'CC BY 4.0'].map((part) => text.indexOf(part));
  expect(order.every((index) => index >= 0)).toBe(true);
  expect([...order].sort((a, b) => a - b)).toEqual(order);

  // The DOI and the licence are links; nothing else in the sentence is.
  await expect(line.getByRole('link', { name: '10.5522/04/29958062' })).toHaveAttribute('href', 'https://doi.org/10.5522/04/29958062');
  await expect(line.getByRole('link', { name: 'CC BY 4.0' })).toHaveAttribute('href', /^https:\/\//);

  // The source chip sits beside it, with the dataset and licence.
  await expect(page.getByTestId('featured-facts').getByRole('button', { name: 'MARRS · CC BY 4.0' })).toBeVisible();
});
test('listen: the status is shown only inside a reference-label cluster, never as a model reading', async ({ page }) => {
  await mockApi(page);
  await page.goto('/listen/', { waitUntil: 'load' });

  const cluster = page.getByTestId('featured-facts').locator('[data-rlabel="reference"]');
  await expect(cluster).toBeVisible();
  await expect(cluster).toContainText('REFERENCE LABEL');
  await expect(cluster).toContainText('Assigned by');
  await expect(cluster).toContainText('MARRS research team');
  await expect(cluster.locator('[data-status]')).toHaveCount(1);

  await expect(page.getByText('MODEL READING')).toHaveCount(0);
  await expect(page.locator('[data-rlabel="model"]')).toHaveCount(0);
});
