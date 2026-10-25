import { test, expect } from '@playwright/test';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { openExplore } from './support/explore';

/**
 * The instrument navigation (06-14, ATLAS-08): exactly four destinations, Listen, Explore, Analyze and
 * Methods, as real links with trailing slashes, and an accessible Menu sheet below 640 px.
 *
 * Every test goes through openExplore, which installs mockApi and stubs the OSM tile host, so no
 * request leaves the machine. The hrefs are the constants the header exports; the spec spells them out
 * again so a change to the constants has to change a test too.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const DESTINATIONS = ['Listen', 'Explore', 'Analyze', 'Methods'];
const HREFS = ['/experience/', '/explore/', '/dashboard/analyze/', '/about/'];

test.describe('destinations', () => {
  test('four destinations with real hrefs, Explore current, Methods opens the existing page', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openExplore(page);
    const nav = page.getByRole('navigation', { name: 'Primary' });
    const links = nav.getByRole('link');
    await expect(links).toHaveText(DESTINATIONS);
    await expect(links).toHaveCount(4);
    for (const [index, href] of HREFS.entries()) await expect(links.nth(index)).toHaveAttribute('href', href);
    await expect(nav.getByRole('link', { name: 'Explore', exact: true })).toHaveAttribute('aria-current', 'page');
    for (const name of ['Listen', 'Analyze', 'Methods']) {
      await expect(nav.getByRole('link', { name, exact: true })).not.toHaveAttribute('aria-current', /.*/);
    }
    await expect(page.getByText(/^Contract v\d+ · \d+ sites?$/)).toBeVisible();

    await nav.getByRole('link', { name: 'Methods', exact: true }).click();
    await expect(page).toHaveURL(/\/about\/$/);
    // The legacy page renders its own Navbar, not the instrument header.
    await expect(page.getByRole('navigation').first()).toBeVisible();
    await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(0);
  });
});
