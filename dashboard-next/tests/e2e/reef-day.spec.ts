import { expect, test, type Page } from '@playwright/test';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';

/** The reef's day on the home page (docs/level-up.md): the picture is the control, and it plays the real minute pointed at. */
test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

const picture = (page: Page) => page.getByTestId('reef-day-picture');
const loaded = (page: Page) => page.getByTestId('reef-day-loaded');

async function open(page: Page) {
  await mockApi(page);
  await page.goto('/');
  await expect(picture(page)).toHaveAttribute('data-ready', 'true');
}

/** The middle of an hour's cell, in page pixels. */
async function cell(page: Page, row: number, hour: number) {
  const box = (await picture(page).boundingBox())!;
  const ruler = box.width < 640 ? 44 : 48;
  return { x: box.x + ((hour + 0.5) * box.width) / 24, y: box.y + ruler + ((row + 0.6) * (box.height - ruler - (box.width >= 1024 ? 30 : 0))) / 4 };
}

test('pressing an hour plays that reef at that hour, and pressing it again pauses', async ({ page }) => {
  await open(page);
  await expect(loaded(page)).toHaveAttribute('data-playing', 'false');
  const request = page.waitForRequest(/\/audio\/reef-day\/20220908\/ind_N1_03\.wav$/);
  const at = await cell(page, 1, 3);
  await page.mouse.click(at.x, at.y);
  expect((await (await request).response())?.status()).toBe(200);
  await expect(loaded(page)).toHaveAttribute('data-playing', 'true');
  await expect(page.getByTestId('reef-day-time')).toHaveText('03:00');
  await expect(page.getByTestId('reef-day-open-hour').locator('[data-source-line]')).toContainText('recorded 2022-09-08 03:00');
  await page.mouse.click(at.x, at.y);
  await expect(loaded(page)).toHaveAttribute('data-playing', 'false');
});

test('dragging moves the line at once and plays the hour it is let go on', async ({ page }) => {
  await open(page);
  const from = await cell(page, 3, 20);
  const to = await cell(page, 3, 5);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.getByTestId('reef-day-time')).toHaveText('05:00');
  await page.mouse.up();
  await expect(loaded(page)).toHaveAttribute('data-hour', '5');
  await expect(loaded(page)).toHaveAttribute('data-playing', 'true');
});

test('the keyboard chooses the hour and the reef, and Enter plays and pauses', async ({ page }) => {
  await open(page);
  await picture(page).focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowUp');
  await expect(picture(page)).toHaveAttribute('aria-valuetext', '01:00, Restored 32 to 53 months site, ind_R1');
  await page.keyboard.press('Enter');
  await expect(loaded(page)).toHaveAttribute('data-playing', 'true');
  await expect(loaded(page)).toHaveAttribute('data-site', 'ind_R1');
  await page.keyboard.press('Enter');
  await expect(loaded(page)).toHaveAttribute('data-playing', 'false');
});

test('starting a gallery clip and the day never sound together', async ({ page }) => {
  await open(page);
  const at = await cell(page, 0, 10);
  await page.mouse.click(at.x, at.y);
  await expect(loaded(page)).toHaveAttribute('data-playing', 'true');
  await page.getByTestId('sample-gallery').getByRole('button', { name: 'Play', exact: true }).first().click();
  await expect(page.getByTestId('sample-gallery').getByRole('button', { name: 'Pause', exact: true })).toHaveCount(1);
  await expect(loaded(page)).toHaveAttribute('data-playing', 'false');
});

test('one band plays alone from the band controls', async ({ page }) => {
  await open(page);
  await page.getByTestId('reef-day-open-hour').getByRole('button', { name: /^High/ }).click();
  await expect(page.getByTestId('band-playing-line')).toContainText('Playing Low, 50 to 800 Hz only.');
});

test('a record that does not load says so, and Retry brings it back', async ({ page }) => {
  await mockApi(page);
  let broken = true;
  await page.route('**/reef-day/20220908/manifest.json', (route) => (broken ? route.fulfill({ status: 500, body: '' }) : route.fallback()));
  await page.goto('/');
  await expect(page.getByText('The day could not be loaded.')).toBeVisible({ timeout: 20_000 });
  await expect(page.getByTestId('sample-gallery')).toBeVisible();
  broken = false;
  await page.getByRole('button', { name: /retry|try again/i }).first().click();
  await expect(picture(page)).toBeVisible();
});

test('nothing repaints while idle, and no width scrolls sideways', async ({ page }) => {
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await open(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(0);
  }
  const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
  expect(running).toBe(0);
});
