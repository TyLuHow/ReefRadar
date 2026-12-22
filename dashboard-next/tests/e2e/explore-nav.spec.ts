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
const HREFS = ['/listen/', '/explore/', '/dashboard/analyze/', '/about/'];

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

test.describe('Listen', () => {
  test('following Listen from /explore lands on /listen with Listen marked current', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await openExplore(page);
    await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Listen', exact: true }).click();
    await expect(page).toHaveURL(/\/listen\/$/);
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link')).toHaveText(['Listen', 'Explore', 'Analyze', 'Methods']);
    await expect(nav.getByRole('link', { name: 'Listen', exact: true })).toHaveAttribute('aria-current', 'page');
    await expect(nav.getByRole('link', { name: 'Explore', exact: true })).not.toHaveAttribute('aria-current', /.*/);
    // The legacy Navbar is not rendered on /listen: only the instrument header's navigation exists.
    await expect(page.getByRole('navigation', { name: 'Primary' })).toHaveCount(1);
  });
});

const CHIP = /^Contract v\d+ · \d+ sites?$/;

test.describe('mobile menu', () => {
  test('at 390 the links collapse into a Menu sheet that traps focus, closes on Escape and returns focus', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await openExplore(page);
    const header = page.locator('header').filter({ has: page.getByText('ReefRadar', { exact: true }) });
    const menu = header.getByRole('button', { name: 'Menu', exact: true });
    const inline = header.getByRole('navigation', { name: 'Primary' });
    await expect(inline).toBeHidden();
    await expect(menu).toBeVisible();
    const box = await menu.boundingBox();
    expect(box?.width).toBeGreaterThanOrEqual(44);
    expect(box?.height).toBeGreaterThanOrEqual(44);
    await expect(menu).toHaveAttribute('aria-haspopup', 'dialog');
    await expect(menu).toHaveAttribute('aria-expanded', 'false');

    await menu.click();
    const dialog = page.getByRole('dialog', { name: 'Menu', exact: true });
    await expect(dialog).toBeVisible();
    await expect(menu).toHaveAttribute('aria-expanded', 'true');
    const controls = await menu.getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    await expect(page.locator(`[id="${controls}"]`)).toHaveCount(1);
    await expect.poll(() => dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);

    // The four links are 56 px rows in order, Explore marked, then the chip and the Methods and limits link.
    const links = dialog.getByRole('navigation', { name: 'Primary' }).getByRole('link');
    await expect(links).toHaveText(['Listen', 'Explore', 'Analyze', 'Methods']);
    await expect(links.nth(1)).toHaveAttribute('aria-current', 'page');
    for (let index = 0; index < 4; index += 1) {
      const row = await links.nth(index).boundingBox();
      expect(row?.height).toBeGreaterThanOrEqual(56);
    }
    await expect(dialog.getByText(CHIP)).toBeVisible();
    await expect(dialog.getByRole('link', { name: 'Methods and limits', exact: true })).toHaveAttribute('href', '/about/');

    // Tab cycles inside the sheet and never reaches the page behind it.
    for (let press = 0; press < 12; press += 1) {
      await page.keyboard.press('Tab');
      expect(await dialog.evaluate((node) => node.contains(document.activeElement))).toBe(true);
    }

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();

    // Reopen and choose Methods: the sheet closes and the page navigates.
    await menu.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Methods', exact: true }).click();
    await expect(page).toHaveURL(/\/about\/$/);
    await expect(page.getByRole('dialog', { name: 'Menu', exact: true })).toHaveCount(0);
  });

  test('the close button and a scrim press dismiss the sheet and focus returns to the Menu button', async ({ page }) => {
    // 600 px is still a phone layout (below 640) but wider than nothing: the 420 px panel leaves a scrim strip on the left.
    await page.setViewportSize({ width: 600, height: 844 });
    await openExplore(page);
    const menu = page.getByRole('button', { name: 'Menu', exact: true });
    const dialog = page.getByRole('dialog', { name: 'Menu', exact: true });

    await menu.click();
    await expect(dialog).toBeVisible();
    await dialog.getByRole('button', { name: 'Close', exact: true }).click();
    await expect(dialog).toBeHidden();
    await expect(menu).toBeFocused();

    await menu.click();
    await expect(dialog).toBeVisible();
    await page.mouse.click(40, 400);
    await expect(dialog).toBeHidden();
    await expect(menu).toHaveAttribute('aria-expanded', 'false');
    await expect(menu).toBeFocused();
  });

  test('at 768 the four links are visible and only the contract chip is hidden', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 900 });
    await openExplore(page);
    const nav = page.getByRole('navigation', { name: 'Primary' });
    await expect(nav.getByRole('link')).toHaveText(['Listen', 'Explore', 'Analyze', 'Methods']);
    await expect(nav.getByRole('link').first()).toBeVisible();
    await expect(page.getByRole('button', { name: 'Menu', exact: true })).toBeHidden();
    await expect(page.getByText(CHIP)).toBeHidden();
  });
});
