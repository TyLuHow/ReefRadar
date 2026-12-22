import { test, expect, type Page } from '@playwright/test';
import { mockApi, expectNoUnhandledApiCalls } from './support/mock-api';

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

/**
 * Audio-surface truth suite (01-17, TRUTH-03/07/08, D-05/D-07/D-09/D-16).
 *
 * Covers the legacy listening surfaces this plan rewires onto real,
 * manifest-sourced MARRS excerpts: the A/B demo (/dashboard/compare), the
 * crossfader, Experience demo mode (/experience?mode=demo) and Location
 * Compare (/experience?mode=compare). Grows across Task 1/2/3 of this plan.
 */

const DEMO_PAIR_PATHS = [
  '/audio/marrs/ind_H1_20220830_120000.wav',
  '/audio/marrs/ind_D1_20220830_120000.wav',
];

// Banned claims (TRUTH-07): species/behaviour names, condition claims not
// backed by the manifest, and the "living spectrogram" fabrication.
const BANNED_CLAIMS = [
  'fish call',
  'fish chorus',
  'parrotfish',
  'snapping shrimp',
  'shrimp activity',
  'bleaching',
  'bleached',
  'coral cover',
  'overfishing',
  'living spectrogram',
  'biotic complexity',
];

async function trackAudioRequests(page: Page) {
  const audioRequests: { path: string; status: number; contentType: string | null }[] = [];
  page.on('response', async (response) => {
    const url = new URL(response.url());
    if (!url.pathname.startsWith('/audio/')) return;
    audioRequests.push({
      path: url.pathname,
      status: response.status(),
      contentType: response.headers()['content-type'] ?? null,
    });
  });
  return audioRequests;
}

test.describe('A/B demo plays the real, manifest-sourced pair (Task 1)', () => {
  test('/dashboard/compare requests exactly the demoPair excerpts', async ({ page }) => {
    await mockApi(page);
    const audioRequests = await trackAudioRequests(page);

    await page.goto('/dashboard/compare/');
    await page.getByRole('button', { name: /^play$/i }).click();

    await expect.poll(() => audioRequests.length, { timeout: 15000 }).toBeGreaterThanOrEqual(2);

    const paths = audioRequests.map((r) => r.path).sort();
    expect(paths).toEqual([...DEMO_PAIR_PATHS].sort());
    for (const req of audioRequests) {
      expect(req.status).toBe(200);
      expect(req.contentType).toContain('audio/wav');
    }
  });

  test('/experience?mode=demo requests exactly the demoPair excerpts', async ({ page }) => {
    await mockApi(page);
    const audioRequests = await trackAudioRequests(page);

    await page.goto('/experience/?mode=demo');
    await page.getByRole('button', { name: /^play$/i }).click();

    await expect.poll(() => audioRequests.length, { timeout: 15000 }).toBeGreaterThanOrEqual(2);

    const paths = audioRequests.map((r) => r.path).sort();
    expect(paths).toEqual([...DEMO_PAIR_PATHS].sort());
  });
});

test.describe('Honest copy, no fabricated claims (Task 2)', () => {
  test('/dashboard/compare contains no banned claims and discloses MARRS attribution', async ({ page }) => {
    await mockApi(page);
    await page.goto('/dashboard/compare/');
    const bodyText = (await page.locator('body').innerText()).toLowerCase();
    for (const claim of BANNED_CLAIMS) {
      expect(bodyText, `banned claim "${claim}" found on /dashboard/compare`).not.toContain(claim);
    }
    expect(bodyText).toContain('williams & jones 2025');
  });

  test('/experience?mode=demo contains no banned claims and discloses MARRS attribution', async ({ page }) => {
    await mockApi(page);
    await page.goto('/experience/?mode=demo');
    await expect(page.getByRole('button', { name: /^play$/i })).toBeVisible();
    const bodyText = (await page.locator('body').innerText()).toLowerCase();
    for (const claim of BANNED_CLAIMS) {
      expect(bodyText, `banned claim "${claim}" found on /experience?mode=demo`).not.toContain(claim);
    }
    expect(bodyText).toContain('assigned by marrs');
  });

  test('crossfader shows static endpoint captions regardless of slider position', async ({ page }) => {
    await mockApi(page);
    await page.goto('/dashboard/compare/');
    const before = await page.locator('body').innerText();
    const slider = page.getByRole('slider', { name: /crossfade between healthy and degraded/i });
    await slider.focus();
    await slider.press('End');
    const after = await page.locator('body').innerText();
    expect(after).toBe(before);
  });
});

test.describe('Location Compare: real files only, no missing audio (Task 3)', () => {
  test('the compare manifest lists only aus and ind, and every file path returns 200', async ({ request, baseURL }) => {
    const manifestRes = await request.get(`${baseURL}/audio/compare/manifest.json`);
    expect(manifestRes.ok()).toBe(true);
    const manifest = await manifestRes.json();

    expect(manifest.locations.map((l: { id: string }) => l.id).sort()).toEqual(['aus', 'ind']);

    for (const location of manifest.locations) {
      for (const filePath of Object.values(location.files) as string[]) {
        const res = await request.get(`${baseURL}${filePath}`);
        expect(res.ok(), `${filePath} should return 200`).toBe(true);
      }
    }
  });

  test('/experience?mode=compare contains no banned claims and no invented biology', async ({ page }) => {
    await mockApi(page);
    await page.goto('/experience/?mode=compare');
    await expect(page.getByText('Compare Locations').first()).toBeVisible();
    const bodyText = (await page.locator('body').innerText()).toLowerCase();
    for (const claim of BANNED_CLAIMS) {
      expect(bodyText, `banned claim "${claim}" found on /experience?mode=compare`).not.toContain(claim);
    }
    expect(bodyText).not.toContain('5 countries');
  });
});

/**
 * 07-11 (LISTEN-04, LISTEN-02): the legacy /experience players filter through the production band graph
 * over the one cited band table, name their bands by frequency only, cite the studies, and say where each
 * clip came from.
 */
const LOW_TOGGLE = 'Low, 50 to 800 Hz';
const HIGH_TOGGLE = 'High, 2 to 7 kHz';
const CITATION_LINE = 'Bands from Lamont et al. 2021 and Williams et al. 2022.';

async function expectCitedToggles(page: Page) {
  const toggles = page.locator('[data-legacy-band-toggles]');
  await expect(toggles).toHaveCount(1);
  await expect(toggles.getByRole('button')).toHaveCount(2);
  await expect(toggles.getByRole('button', { name: LOW_TOGGLE, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(toggles.getByRole('button', { name: HIGH_TOGGLE, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(toggles.locator('[data-legacy-band-playing]')).toHaveText('Playing the whole recording (both bands on).');
  const citation = toggles.locator('[data-legacy-band-citation]');
  await expect(citation).toHaveText(CITATION_LINE);
  const hrefs = await citation.locator('a').evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
  expect(hrefs).toHaveLength(2);
  expect(hrefs[0]).toMatch(/10\.1111\/1365-2664\.14089$/);
  expect(hrefs[1]).toMatch(/10\.1016\/j\.ecolind\.2022\.108986$/);
}

async function expectSourceFacts(page: Page, expected: number) {
  const lines = page.locator('[data-source-line]');
  await expect(lines).toHaveCount(expected);
  for (let index = 0; index < expected; index++) {
    const line = lines.nth(index);
    const site = await line.getAttribute('data-site');
    expect(site).toBeTruthy();
    const text = (await line.innerText()).replace(/\s+/g, ' ');
    expect(text).toContain(site as string);
    expect(text).toContain('MARRS');
    expect(text).toContain('on the recorder clock (timezone unverified)');
    expect(text).toContain('10.5522/04/29958062');
    expect(text).toContain('CC BY 4.0');
  }
}

async function expectBandsNamedByFrequency(page: Page) {
  const bodyText = (await page.locator('body').innerText()).toLowerCase();
  for (const claim of BANNED_CLAIMS) {
    expect(bodyText, `banned claim "${claim}"`).not.toContain(claim);
  }
  expect(bodyText).not.toContain('hz)');
  expect(bodyText).not.toContain('mid (');
}

async function keepOnlyHigh(page: Page) {
  const toggles = page.locator('[data-legacy-band-toggles]');
  await toggles.getByRole('button', { name: LOW_TOGGLE, exact: true }).click();
  await expect(toggles.getByRole('button', { name: LOW_TOGGLE, exact: true })).toHaveAttribute('aria-pressed', 'false');
  await expect(toggles.locator('[data-legacy-band-playing]')).toHaveText(`Playing ${HIGH_TOGGLE} only.`);
  // The last band cannot be turned off.
  await toggles.getByRole('button', { name: HIGH_TOGGLE, exact: true }).click();
  await expect(toggles.getByRole('button', { name: HIGH_TOGGLE, exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(toggles.locator('[data-live-region="legacy-band-refusal"]')).toHaveText('At least one band stays on.');
  await expect(toggles.locator('[data-legacy-band-playing]')).toHaveText(`Playing ${HIGH_TOGGLE} only.`);
}

test.describe('Legacy demo bands and sources (07-11)', () => {
  test('/experience?mode=demo: cited toggles, playing line, citation and one source line per clip', async ({ page }) => {
    await mockApi(page);
    await page.goto('/experience/?mode=demo');
    await expect(page.getByRole('button', { name: /^play$/i })).toBeVisible();
    await expectCitedToggles(page);
    await expectSourceFacts(page, 2);
    await expectBandsNamedByFrequency(page);

    await page.getByRole('button', { name: /^play$/i }).click();
    await expect(page.getByRole('button', { name: /^pause$/i })).toBeVisible({ timeout: 15000 });
    await keepOnlyHigh(page);
  });
});

test.describe('Legacy location compare bands and sources (07-11)', () => {
  test('/experience?mode=compare: cited toggles, playing line, citation and a source line per track', async ({ page }) => {
    await mockApi(page);
    await page.goto('/experience/?mode=compare');
    await expect(page.getByText('Compare Locations').first()).toBeVisible();
    await expectCitedToggles(page);
    await expectSourceFacts(page, 2);
    await expectBandsNamedByFrequency(page);

    await page.getByRole('button', { name: /^play$/i }).click();
    await expect(page.getByRole('button', { name: /^pause$/i })).toBeVisible({ timeout: 15000 });
    await keepOnlyHigh(page);
  });
});

test.describe('Legacy sample view bands and source (07-11)', () => {
  const SAMPLE_URL = '/experience/?sample=aus_D1_20230208_120000';
  const SAMPLE_PATH = '/audio/marrs/aus_D1_20230208_120000.wav';

  test('/experience?sample: cited toggles and a source line, nothing plays before a press, then the committed path plays through the bands', async ({ page }) => {
    await mockApi(page);
    const audioRequests = await trackAudioRequests(page);
    await page.goto(SAMPLE_URL);
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await expectCitedToggles(page);
    await expectSourceFacts(page, 1);
    await expectBandsNamedByFrequency(page);
    await expect(page.locator('body')).not.toContainText('Hz)');

    // Nothing is requested or played before a press.
    await page.waitForTimeout(500);
    expect(audioRequests).toHaveLength(0);

    const audioRequest = page.waitForRequest(/\/audio\/marrs\/aus_D1_20230208_120000\.wav$/);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    const request = await audioRequest;
    expect(new URL(request.url()).pathname).toBe(SAMPLE_PATH);
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({ timeout: 15000 });
    await keepOnlyHigh(page);
  });

  test('/experience?sample without Web Audio: the plain element plays, no band toggles, one honest line', async ({ page }) => {
    await page.addInitScript(() => {
      const scope = window as unknown as Record<string, unknown>;
      delete scope.AudioContext;
      delete scope.webkitAudioContext;
      Object.defineProperty(window, 'AudioContext', { value: undefined, configurable: true });
      Object.defineProperty(window, 'webkitAudioContext', { value: undefined, configurable: true });
    });
    await mockApi(page);
    const audioRequests = await trackAudioRequests(page);
    await page.goto(SAMPLE_URL);
    await expect(page.getByRole('button', { name: 'Play', exact: true })).toBeVisible();
    await expect(page.locator('[data-legacy-band-toggles]')).toHaveCount(0);
    await expect(page.locator('[data-legacy-no-web-audio]')).toHaveText(
      'This browser has no Web Audio, so bands and level matching are off. The recording plays unfiltered, at its original level.',
    );
    await expectSourceFacts(page, 1);

    await page.waitForTimeout(500);
    expect(audioRequests).toHaveLength(0);
    const audioRequest = page.waitForRequest(/\/audio\/marrs\/aus_D1_20230208_120000\.wav$/);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await audioRequest;
  });

  test('/experience?sample when the audio context cannot start: plays unfiltered and says so, with no band toggles', async ({ page }) => {
    await page.addInitScript(() => {
      const Refuses = function () {
        throw new Error('no audio context available');
      };
      Object.defineProperty(window, 'AudioContext', { value: Refuses, configurable: true });
      Object.defineProperty(window, 'webkitAudioContext', { value: Refuses, configurable: true });
    });
    await mockApi(page);
    await page.goto(SAMPLE_URL);
    await page.getByRole('button', { name: 'Play', exact: true }).click();
    await expect(page.getByRole('button', { name: 'Pause', exact: true })).toBeVisible({ timeout: 15000 });
    await expect(page.locator('[data-legacy-band-toggles]')).toHaveCount(0);
    await expect(page.locator('[data-legacy-no-web-audio]')).toBeVisible();
  });
});
