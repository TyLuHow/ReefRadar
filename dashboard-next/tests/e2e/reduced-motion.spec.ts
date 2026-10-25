import { test, expect, type Page } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { hasWebGL2, isolatedSite, openExplore } from './support/explore';
import { SURFACE, liveCell, openSection, settleFrames } from './support/fixtures';
import { FIXTURE_SLUGS } from '../../src/features/fixtures/slugs';

/**
 * Reduced motion (04-22, DS-06): with the OS preference or the Reduced motion toggle, nothing in any
 * section animates, every element computes a zero transition duration, and playback advances the
 * playhead in 1 s steps with no requestAnimationFrame calls. And with motion allowed, no frame loop
 * runs while idle.
 *
 * Real-device performance budgets are Phase 16 (backstop); this spec proves the contract in
 * Chromium by counting requestAnimationFrame calls and reading computed styles.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

/** Wrap requestAnimationFrame with a counter before any page script runs. */
async function countFrames(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const w = window as unknown as { __rafCalls: number };
    w.__rafCalls = 0;
    const original = window.requestAnimationFrame.bind(window);
    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      w.__rafCalls += 1;
      return original(callback);
    };
  });
}

const frameCalls = (page: Page) => page.evaluate(() => (window as unknown as { __rafCalls: number }).__rafCalls);
const resetFrames = (page: Page) =>
  page.evaluate(() => {
    (window as unknown as { __rafCalls: number }).__rafCalls = 0;
  });

/** Running animations, and the elements in the surface whose transition-duration is not all 0s. */
async function motionVerdict(page: Page): Promise<{ animations: number; transitions: string[] }> {
  return page.evaluate((surface) => {
    const root = document.querySelector(surface) as HTMLElement;
    const transitions: string[] = [];
    for (const el of [root, ...Array.from(root.querySelectorAll<HTMLElement>('*'))]) {
      const durations = getComputedStyle(el).transitionDuration.split(',').map((value) => value.trim());
      if (durations.some((value) => value !== '0s')) {
        const cell = el.closest('[data-fixture-state]');
        const where = cell ? `${cell.getAttribute('data-fixture-primitive')}/${cell.getAttribute('data-fixture-state')} ` : '';
        transitions.push(`${where}${el.tagName.toLowerCase()}.${(el.getAttribute('class') ?? '').slice(0, 60)}: ${durations.join(',')}`);
      }
    }
    return { animations: document.getAnimations().length, transitions: transitions.slice(0, 5) };
  }, SURFACE);
}

test.describe('with the OS preference (prefers-reduced-motion: reduce)', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const slug of FIXTURE_SLUGS) {
    test(`${slug}: no running animation and every transition is 0s`, async ({ page }) => {
      test.setTimeout(90_000);
      await openSection(page, slug);
      // Poll, never wait a fixed time: an entrance animation that is going to run has started by now,
      // and one that was wrongly left running keeps the count above zero.
      await expect.poll(() => motionVerdict(page)).toEqual({ animations: 0, transitions: [] });
    });
  }
});

test.describe('with the Reduced motion toggle (?reduced=1) and no OS preference', () => {
  for (const slug of ['motion', 'transport', 'compare', 'sheet']) {
    test(`${slug}: no running animation and every transition is 0s`, async ({ page }) => {
      test.setTimeout(90_000);
      await openSection(page, slug, { reduced: true });
      await expect(page.locator(SURFACE)).toHaveAttribute('data-reduced-motion', 'true');
      await expect.poll(() => motionVerdict(page)).toEqual({ animations: 0, transitions: [] });
    });
  }
});

// ---- /explore (06-17, ATLAS-02; UI-SPEC "Motion") -----------------------------------------------------------

interface ExploreSite {
  site_id: string;
  latitude: number;
  longitude: number;
  projection: unknown;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const EXPLORE_SITES = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as {
    sites: ExploreSite[];
  }
).sites;
// A site with an acoustic position, so it is a mark of the sound lens too (a location-only site sits in the tray there).
const EXPLORE_TARGET = isolatedSite(EXPLORE_SITES.filter((site) => site.projection !== null));
/** A camera at the sites level of the semantic zoom, centred on the isolated site, so its mark can be pressed. */
const TARGET_CAMERA = `?lat=${EXPLORE_TARGET.latitude}&lng=${EXPLORE_TARGET.longitude}&z=12`;

const markOf = (page: Page, siteId: string) => page.getByRole('button', { name: new RegExp(`^${siteId},`) });

/** The real-render tests need WebGL2: a machine without it skips them, CI (which sets CI) fails instead. */
async function requireWebGL2(page: Page) {
  const available = await hasWebGL2(page);
  if (process.env.CI) {
    expect(available, 'CI image must provide WebGL2 (software GL); the explore motion tests may not be skipped in CI').toBe(true);
  } else {
    test.skip(!available, 'No WebGL2 in this browser: the real-render branch cannot run here.');
  }
}

/** The two Atlas motion tokens as the surface computes them, in milliseconds (a minified `0ms` can read back as `0s`). */
function atlasDurations(page: Page): Promise<{ fly: number; morph: number }> {
  return page.evaluate((surface) => {
    const style = getComputedStyle(document.querySelector(surface) as HTMLElement);
    const ms = (name: string) => {
      const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+))(ms|s)\s*$/i.exec(style.getPropertyValue(name));
      if (match === null) return Number.NaN;
      return Number(match[1]) * (match[2]!.toLowerCase() === 's' ? 1000 : 1);
    };
    return { fly: ms('--duration-atlas-fly'), morph: ms('--duration-atlas-morph') };
  }, SURFACE);
}

/**
 * Every mark's computed transform, keyed by its accessible name. The computed value, not the inline style: the inline
 * transform is the target the layer writes at once, and only the computed one shows a transition still in flight.
 */
const markTransforms = (page: Page) =>
  page.evaluate(() =>
    Object.fromEntries(
      Array.from(document.querySelectorAll<HTMLElement>('[data-mark-layer] [data-mark]')).map((mark) => [
        mark.getAttribute('aria-label') ?? mark.id,
        getComputedStyle(mark).transform,
      ]),
    ),
  );

test.describe('/explore with the OS preference (prefers-reduced-motion: reduce)', () => {
  test.use({ reducedMotion: 'reduce' });

  for (const state of [
    { name: 'default', query: '' },
    { name: 'a site selected, the Bench open', query: `?site=${EXPLORE_TARGET.site_id}` },
    { name: 'the sound lens', query: '?lens=sound' },
  ]) {
    test(`${state.name}: no running animation and every transition is 0s`, async ({ page }) => {
      test.setTimeout(90_000);
      await openExplore(page, state.query);
      await expect.poll(() => motionVerdict(page)).toEqual({ animations: 0, transitions: [] });
    });
  }

  test('the Atlas fly and morph durations compute to 0ms', async ({ page }) => {
    await openExplore(page);
    await expect.poll(() => atlasDurations(page)).toEqual({ fly: 0, morph: 0 });
  });

  test('a lens switch reaches its final positions within one frame; the ring and focus are kept', async ({ page }) => {
    await openExplore(page, TARGET_CAMERA);
    await requireWebGL2(page);
    const mark = markOf(page, EXPLORE_TARGET.site_id);
    await mark.click();
    await expect(mark).toHaveAttribute('aria-pressed', 'true');
    await expect(mark.locator('[data-selected-ring]')).toHaveCount(1);

    // Pressed by the keyboard on the toggle itself, so the focus the switch must keep is the toggle's own.
    const sound = page.getByRole('radio', { name: 'By sound', exact: true });
    await sound.focus();
    await page.keyboard.press('Space');
    await expect.poll(() => new URL(page.url()).searchParams.get('lens')).toBe('sound');
    // One animation frame after the change is applied (two rAF ticks: the style flush and the paint), the marks are home.
    await settleFrames(page);
    const atFrame = await markTransforms(page);
    expect(Object.keys(atFrame).length).toBeGreaterThan(0);
    await page.waitForTimeout(500);
    expect(await markTransforms(page)).toEqual(atFrame);

    // The selected mark keeps its ring in the sound lens, and focus is still on the toggle.
    await expect(page.locator(`[data-mark-layer] [data-mark][aria-pressed="true"] [data-selected-ring]`)).toHaveCount(1);
    await expect(sound).toBeFocused();
    expect(await motionVerdict(page)).toEqual({ animations: 0, transitions: [] });
  });
});

test.describe('/explore with motion allowed', () => {
  test('no requestAnimationFrame call runs while the page is idle', async ({ page }) => {
    await countFrames(page);
    await openExplore(page);
    await requireWebGL2(page);
    // Let anything started by the load finish, then watch a quiet second.
    await page.waitForTimeout(1500);
    await resetFrames(page);
    await page.waitForTimeout(1000);
    expect(await frameCalls(page)).toBe(0);
  });

  test('the probe is live: with motion allowed the marks are still travelling one frame after a lens switch', async ({ page }) => {
    await openExplore(page, TARGET_CAMERA);
    await requireWebGL2(page);
    await page.getByRole('radio', { name: 'By sound', exact: true }).click();
    await expect.poll(() => new URL(page.url()).searchParams.get('lens')).toBe('sound');
    await settleFrames(page);
    const atFrame = await markTransforms(page);
    await page.waitForTimeout(500);
    expect(await markTransforms(page)).not.toEqual(atFrame);
  });

  test('the probe is live: motion allowed gives non-zero Atlas tokens and the probe finds transitions', async ({ page }) => {
    await openExplore(page, TARGET_CAMERA);
    await requireWebGL2(page);
    const { fly, morph } = await atlasDurations(page);
    expect(fly).toBeGreaterThan(0);
    expect(morph).toBeGreaterThan(0);
    await expect.poll(async () => (await motionVerdict(page)).transitions.length).toBeGreaterThan(0);
  });
});

test.describe('the probe is live', () => {
  test('with motion allowed the same probe finds transitions, so a zero above means something', async ({ page }) => {
    await openSection(page, 'button');
    await expect.poll(async () => (await motionVerdict(page)).transitions.length).toBeGreaterThan(0);
  });
});

test.describe('the frame loop', () => {
  test('motion allowed: no requestAnimationFrame call runs while the page is idle', async ({ page }) => {
    await countFrames(page);
    await openSection(page, 'transport');
    // Let anything started by the load finish, then watch a quiet second.
    await page.waitForTimeout(1000);
    await resetFrames(page);
    await page.waitForTimeout(1000);
    expect(await frameCalls(page)).toBe(0);
  });

  test('the counter is live: motion allowed and playing, the playhead runs a frame loop', async ({ page }) => {
    await countFrames(page);
    await openSection(page, 'transport');
    const live = await liveCell(page, 'transport');
    const group = live.getByRole('group', { name: 'Playback', exact: true });
    await expect(group).toHaveAttribute('data-transport-status', 'idle');
    await resetFrames(page);
    await group.getByRole('button', { name: 'Play' }).click();
    await expect(group).toHaveAttribute('data-transport-status', 'playing');
    await expect.poll(() => frameCalls(page)).toBeGreaterThan(0);
    await group.getByRole('button', { name: 'Pause' }).click();
    await expect(group).toHaveAttribute('data-transport-status', 'idle');
  });

  test.describe('reduced motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('playing steps the playhead and the readout once per second with no requestAnimationFrame call', async ({ page }) => {
      await countFrames(page);
      await openSection(page, 'transport');
      const live = await liveCell(page, 'transport');
      const group = live.getByRole('group', { name: 'Playback', exact: true });
      await expect(group).toHaveAttribute('data-transport-status', 'idle');
      const playhead = live.locator('[data-playhead]').first();
      const readout = group.getByTestId('transport-readout');
      const transformOf = () => playhead.evaluate((el) => (el as HTMLElement).style.transform);
      // The transform is set by an effect: capture it only once it exists, so '' before mount cannot pass not.toBe(before).
      await expect.poll(transformOf).not.toBe('');
      const before = await transformOf();
      await expect(readout).toHaveText(/^00:00\.0 \//);

      await group.getByRole('button', { name: 'Play' }).click();
      await expect(group).toHaveAttribute('data-transport-status', 'playing');
      await resetFrames(page);
      // 1.5 s covers at least one 1 Hz tick: the playhead and the readout move, and no frame was requested.
      // Wait for the tick to have happened first, so the zero-frames assertion is made after the clock advanced.
      await expect(readout).not.toHaveText(/^00:00\.0 \//);
      await expect.poll(transformOf).not.toBe(before);
      expect(await frameCalls(page)).toBe(0);

      await group.getByRole('button', { name: 'Pause' }).click();
      await expect(group).toHaveAttribute('data-transport-status', 'idle');
    });
  });
});

