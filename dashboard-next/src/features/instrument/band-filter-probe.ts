/**
 * The offline band-filter probe (LISTEN-04, 07-05). Renders a real committed excerpt through the PRODUCTION
 * band graph (`buildBandGraph`) in an `OfflineAudioContext` and measures what the filter did, with the app's
 * own STFT (`frameMagnitudes`). It exists so a test can prove, on real recordings, that each band filter keeps
 * its band and removes what lies well outside it; it plays nothing and is never reachable by a listener:
 * `ListenPage` attaches it to `window.__reefBandFilterProbe` only in builds made with
 * NEXT_PUBLIC_E2E_HOOKS=1 (the same rule as `__reefMap`, never set on Vercel).
 *
 * The gate (RESEARCH F5): "everything outside the pass band drops 24 dB" cannot hold for any realistic filter
 * on a clip that ends at 8 kHz (the slivers within an octave of an edge are only a few dB down), so the gate is
 * measured on guard regions more than an octave outside each edge, plus the in-band loss:
 *  - Low (50 to 800 Hz): below 25 Hz (half the low edge) and 1600 to 8000 Hz (double the high edge, to the
 *    clip's 8 kHz limit);
 *  - High (2000 to 7000 Hz): below 1000 Hz (half the low edge); above double the high edge lies beyond the
 *    clip's range, so there is no upper guard.
 * Every figure is the change in total power over the region, in dB, filtered against unfiltered. The
 * unfiltered rendering goes source to destination with no graph in between, so the comparison is against the
 * recording itself.
 */

import { BAND_TABLE, type BandId } from './band-table';
import { buildBandGraph } from './audio-engine';
import { frameMagnitudes } from './dsp';
import { isClipPath, loadClip } from './useClipSpectrogram';

/** The rate both renderings run at: a typical browser output rate, three times the clips' 16 kHz. */
const RENDER_RATE_HZ = 48000;
/** An 8192-point window gives 5.9 Hz bins at 48 kHz, fine enough to tell 25 Hz from the 50 Hz edge. */
const MEASURE_FFT_SIZE = 8192;
const MEASURE_HOP = 4096;
/** frameMagnitudes types its spec as the 1024-point constant; the function itself takes any power of two. */
const MEASURE_SPEC = { fftSize: MEASURE_FFT_SIZE, hop: MEASURE_HOP } as unknown as Parameters<typeof frameMagnitudes>[2];
/** The recordings carry nothing above 8 kHz (16 kHz clips); only up to here is measured. */
const CLIP_LIMIT_HZ = 8000;

export interface BandFilterReport {
  /** Change in power across the band's own edges, dB (0 is lossless, negative is attenuation). */
  inBandDropDb: number;
  /** Change in power in each guard region more than an octave outside an edge, dB; empty for 'all'. */
  guardDropsDb: Record<string, number>;
  /** True when the filtered rendering equals the unfiltered one sample for sample. */
  bypassIdentical: boolean;
}

interface Region {
  fromHz: number;
  toHz: number;
}

function regionPower(samples: Float32Array, regions: Record<string, Region>): Record<string, number> {
  const binWidth = RENDER_RATE_HZ / MEASURE_FFT_SIZE;
  const power: Record<string, number> = {};
  const ranges = Object.entries(regions).map(([name, region]) => ({
    name,
    first: Math.max(0, Math.ceil(region.fromHz / binWidth)),
    // A bin counts when its centre is below the region's upper edge.
    last: Math.floor((region.toHz - 1e-9) / binWidth),
  }));
  for (const { name } of ranges) power[name] = 0;
  frameMagnitudes(samples, RENDER_RATE_HZ, MEASURE_SPEC, (_frame, magnitudes) => {
    for (const { name, first, last } of ranges) {
      let sum = 0;
      for (let bin = first; bin <= last; bin++) sum += magnitudes[bin] * magnitudes[bin];
      power[name] += sum;
    }
  });
  return power;
}

function dropDb(filtered: number, unfiltered: number): number {
  if (unfiltered <= 0) return 0;
  return 10 * Math.log10(Math.max(filtered, 1e-30) / unfiltered);
}

async function render(buffer: AudioBuffer, bandId: BandId | 'all' | null): Promise<Float32Array> {
  const context = new OfflineAudioContext(1, buffer.length, RENDER_RATE_HZ);
  const source = context.createBufferSource();
  source.buffer = buffer;
  if (bandId === null) {
    source.connect(context.destination);
  } else {
    // The engine's route: a source gain feeds the shared bus, the bus feeds the band graph.
    const bus = context.createGain();
    source.connect(bus);
    const graph = buildBandGraph(context, bus, context.destination);
    const entry = BAND_TABLE.find((band) => band.id === bandId);
    // Nothing is sounding yet, so the band is taken at once, as the engine does for a first filtered play.
    graph.snap(entry ? { lowHz: entry.lowHz, highHz: entry.highHz } : null);
  }
  source.start(0);
  const rendered = await context.startRendering();
  return rendered.getChannelData(0);
}

/**
 * Renders the excerpt at `urlPath` unfiltered and through the production band graph set to `bandId`
 * ('all' is the unfiltered recording through the bypass branch) and reports the measured change.
 */
export async function measureBandFilter(urlPath: string, bandId: BandId | 'all'): Promise<BandFilterReport> {
  if (!isClipPath(urlPath)) throw new Error('Only /audio/ recordings can be measured.');
  // The same bytes the app plays: the clip loader's own fetch, and a copy, because decoding detaches its input.
  const clip = await loadClip(urlPath);
  // Decoded once, at the render rate; both renderings read the same buffer.
  const decoder = new OfflineAudioContext(1, 1, RENDER_RATE_HZ);
  const buffer = await decoder.decodeAudioData(clip.buffer.slice(0));

  const direct = await render(buffer, null);
  const filtered = await render(buffer, bandId);

  let identical = direct.length === filtered.length;
  for (let index = 0; identical && index < direct.length; index++) {
    if (direct[index] !== filtered[index]) identical = false;
  }

  const entry = BAND_TABLE.find((band) => band.id === bandId);
  if (!entry) {
    const whole = { all: { fromHz: 0, toHz: CLIP_LIMIT_HZ } };
    const change = dropDb(regionPower(filtered, whole).all, regionPower(direct, whole).all);
    return { inBandDropDb: change, guardDropsDb: {}, bypassIdentical: identical };
  }

  const regions: Record<string, Region> = { inBand: { fromHz: entry.lowHz, toHz: entry.highHz } };
  if (bandId === 'low') {
    regions.below25 = { fromHz: 0, toHz: entry.lowHz / 2 };
    regions.from1600to8000 = { fromHz: entry.highHz * 2, toHz: CLIP_LIMIT_HZ };
  } else {
    regions.below1000 = { fromHz: 0, toHz: entry.lowHz / 2 };
  }
  const before = regionPower(direct, regions);
  const after = regionPower(filtered, regions);
  const guardDropsDb: Record<string, number> = {};
  for (const name of Object.keys(regions)) {
    if (name !== 'inBand') guardDropsDb[name] = dropDb(after[name], before[name]);
  }
  return { inBandDropDb: dropDb(after.inBand, before.inBand), guardDropsDb, bypassIdentical: identical };
}
