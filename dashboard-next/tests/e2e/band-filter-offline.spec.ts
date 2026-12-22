import { test, expect } from '@playwright/test';
import { expectNoUnhandledApiCalls, mockApi } from './support/mock-api';
import manifest from '../../src/data/audio-manifest.json';

/**
 * The offline filter gate (LISTEN-04, 07-05, RESEARCH F5). Each real committed excerpt is rendered in an
 * OfflineAudioContext at 48 kHz through the PRODUCTION band graph (`buildBandGraph`, reached through the
 * E2E-only `window.__reefBandFilterProbe`) and measured with the app's own STFT:
 *  - guard regions more than an octave outside each edge drop at least 24 dB (Low: below 25 Hz and 1600 to
 *    8000 Hz; High: below 1000 Hz). "Everything outside the band" is not the gate: the slivers within an
 *    octave of an edge, on a clip that ends at 8 kHz, cannot fall 24 dB for any realistic filter;
 *  - in-band power drops no more than 3 dB, so a muted or mis-set filter cannot pass;
 *  - with both bands on, the rendering equals the unfiltered source sample for sample.
 * Headless Chromium has no listener: this asserts the filter's measured effect, never sound.
 */

const EXCERPTS = ['ind_H1_20220830_120000', 'ind_D1_20220830_120000', 'ind_N1_20220907_120000'] as const;
const BANDS = ['low', 'high'] as const;
const GUARD_DROP_DB = -24;
const IN_BAND_DROP_DB = -3;

interface BandFilterReport {
  inBandDropDb: number;
  guardDropsDb: Record<string, number>;
  bypassIdentical: boolean;
}

type Probe = (urlPath: string, bandId: 'low' | 'high' | 'all') => Promise<BandFilterReport>;

function excerptPath(excerptId: string): string {
  const entry = (manifest as { excerpts: { excerpt_id: string; url_path: string }[] }).excerpts.find((e) => e.excerpt_id === excerptId);
  if (!entry) throw new Error(`No excerpt ${excerptId} in the audio manifest.`);
  return entry.url_path;
}

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

for (const excerptId of EXCERPTS) {
  test.describe(excerptId, () => {
    for (const bandId of BANDS) {
      test(`${bandId} band: guard regions drop at least 24 dB, in-band loses no more than 3 dB`, async ({ page }) => {
        await mockApi(page);
        await page.goto('/listen/', { waitUntil: 'load' });
        await page.waitForFunction(() => typeof (window as unknown as { __reefBandFilterProbe?: unknown }).__reefBandFilterProbe === 'function');

        const urlPath = excerptPath(excerptId);
        const report = await page.evaluate(
          ([url, band]) => (window as unknown as { __reefBandFilterProbe: Probe }).__reefBandFilterProbe(url, band as 'low' | 'high'),
          [urlPath, bandId],
        );

        const measured = { band: bandId, excerpt: excerptId, inBandDropDb: report.inBandDropDb, ...report.guardDropsDb };
        test.info().annotations.push({ type: 'measured', description: JSON.stringify(measured) });

        const guards = Object.entries(report.guardDropsDb);
        expect(guards.map(([name]) => name).sort()).toEqual(bandId === 'low' ? ['below25', 'from1600to8000'] : ['below1000']);
        for (const [name, drop] of guards) {
          expect(drop, `${excerptId} ${bandId} guard ${name}`).toBeLessThanOrEqual(GUARD_DROP_DB);
        }
        expect(report.inBandDropDb, `${excerptId} ${bandId} in band`).toBeGreaterThanOrEqual(IN_BAND_DROP_DB);
        expect(report.inBandDropDb, 'a filter cannot add power').toBeLessThanOrEqual(0.5);
        expect(report.bypassIdentical, 'a band must change the signal').toBe(false);
      });
    }

    test('both bands: the rendering is sample-for-sample the unfiltered source', async ({ page }) => {
      await mockApi(page);
      await page.goto('/listen/', { waitUntil: 'load' });
      await page.waitForFunction(() => typeof (window as unknown as { __reefBandFilterProbe?: unknown }).__reefBandFilterProbe === 'function');

      const urlPath = excerptPath(excerptId);
      const report = await page.evaluate(
        ([url]) => (window as unknown as { __reefBandFilterProbe: Probe }).__reefBandFilterProbe(url, 'all'),
        [urlPath],
      );
      test.info().annotations.push({ type: 'measured', description: JSON.stringify({ band: 'all', excerpt: excerptId, inBandDropDb: report.inBandDropDb }) });

      expect(report.bypassIdentical).toBe(true);
      expect(report.guardDropsDb).toEqual({});
    });
  });
}
