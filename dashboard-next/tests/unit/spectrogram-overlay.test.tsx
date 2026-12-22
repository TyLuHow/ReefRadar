/**
 * The playing-range overlay (07-10, LISTEN-03, UI-SPEC "The playing-range overlay on the spectrogram"): with one band
 * playing, the frequencies outside it are covered by two well layers at 55 % opacity above the canvas; the caption gains
 * one sentence; the picture, its scale and its pixels are untouched. Real data only: the matrix is computed from the
 * committed ind_H1 excerpt. jsdom has no canvas, so getContext is stubbed and ResizeObserver reports a fixed plot size.
 */
import { render, waitFor } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  BAND_TABLE,
  DIMMED_CAPTION,
  PLAYING_RANGE_OPACITY,
  SPECTROGRAM_SPEC,
  Spectrogram,
  computeSpectrogram,
  parseWavPcm16,
  playingRangeCover,
  spectrogramCaption,
  type SpectrogramMatrix,
} from '@/features/instrument';
import { JS_TOKEN_KEYS } from '@/features/ui';
import { getExcerpt } from '@/lib/audio-manifest';
import { readClipBuffer } from './support/clips';

const EXCERPT = getExcerpt('ind_H1_20220830_120000');
const NYQUIST = EXCERPT.sample_rate_hz / 2;
const LOW = BAND_TABLE[0]!;
const HIGH = BAND_TABLE[1]!;

let matrix: SpectrogramMatrix;
beforeAll(() => {
  const wav = parseWavPcm16(readClipBuffer('ind_H1_20220830_120000'));
  matrix = computeSpectrogram(wav.samples, wav.sampleRate);
});

const originalGetContext = HTMLCanvasElement.prototype.getContext;
const originalRO = globalThis.ResizeObserver;
const drawImage = vi.fn();

class StubResizeObserver {
  private readonly callback: ResizeObserverCallback;
  constructor(callback: ResizeObserverCallback) {
    this.callback = callback;
  }
  observe(target: Element) {
    this.callback([{ target, contentRect: { width: 600, height: 240 } } as unknown as ResizeObserverEntry], this as unknown as ResizeObserver);
  }
  unobserve() {}
  disconnect() {}
}

beforeEach(() => {
  drawImage.mockClear();
  globalThis.ResizeObserver = StubResizeObserver as unknown as typeof ResizeObserver;
  HTMLCanvasElement.prototype.getContext = function () {
    return {
      drawImage,
      clearRect: vi.fn(),
      fillRect: vi.fn(),
      createImageData: (w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4), width: w, height: h }),
      putImageData: vi.fn(),
    } as unknown as CanvasRenderingContext2D;
  } as unknown as typeof HTMLCanvasElement.prototype.getContext;
});

afterEach(() => {
  HTMLCanvasElement.prototype.getContext = originalGetContext;
  globalThis.ResizeObserver = originalRO;
});

function Surface({ children }: { children: React.ReactNode }) {
  const style: Record<string, string> = {};
  JS_TOKEN_KEYS.forEach((key, index) => {
    style[`--dir-${key}`] = `#${(index + 16).toString(16).padStart(2, '0').repeat(3)}`;
  });
  return (
    <div data-surface="instrument" style={style}>
      {children}
    </div>
  );
}

const CAPTION = {
  siteId: 'ind_H1',
  dataset: 'MARRS',
  recordedAt: EXCERPT.recorded_at_recorder_clock,
  durationS: EXCERPT.duration_s,
  sampleRateHz: EXCERPT.sample_rate_hz,
  fftSize: SPECTROGRAM_SPEC.fftSize,
};

async function renderWell(props: Partial<React.ComponentProps<typeof Spectrogram>> = {}) {
  const view = render(
    <Surface>
      <Spectrogram source={matrix} variant="hero" description="30 s excerpt." caption={CAPTION} bands={[...BAND_TABLE]} {...props} />
    </Surface>,
  );
  const wrapper = view.container.querySelector('[data-spectrogram]') as HTMLElement;
  await waitFor(() => expect(wrapper).toHaveAttribute('data-ready', 'true'));
  return { ...view, wrapper };
}

const layer = (wrapper: HTMLElement, name: 'below' | 'above') => wrapper.querySelector(`[data-playing-range="${name}"]`) as HTMLElement | null;

describe('Spectrogram: the playing-range overlay', () => {
  it('covers exactly the two out-of-band ranges of High, with heights proportional to the linear axis', async () => {
    const { wrapper } = await renderWell({ playingBand: { lowHz: HIGH.lowHz, highHz: HIGH.highHz } });
    expect(layer(wrapper, 'below')!.style.height).toBe(`${(HIGH.lowHz / NYQUIST) * 100}%`);
    expect(layer(wrapper, 'above')!.style.height).toBe(`${((NYQUIST - HIGH.highHz) / NYQUIST) * 100}%`);
    expect(layer(wrapper, 'below')!.style.height).toBe('25%');
    expect(layer(wrapper, 'above')!.style.height).toBe('12.5%');
  });

  it('covers 0 to 50 Hz and 800 Hz up for Low', async () => {
    const { wrapper } = await renderWell({ playingBand: { lowHz: LOW.lowHz, highHz: LOW.highHz } });
    expect(layer(wrapper, 'below')!.style.height).toBe(`${(LOW.lowHz / NYQUIST) * 100}%`);
    expect(layer(wrapper, 'above')!.style.height).toBe(`${((NYQUIST - LOW.highHz) / NYQUIST) * 100}%`);
  });

  it('draws the layers in the well colour at 55 % opacity, clipped, above the canvas and below the hairlines', async () => {
    const { wrapper } = await renderWell({ playingBand: HIGH });
    expect(PLAYING_RANGE_OPACITY).toBe(0.55);
    for (const name of ['below', 'above'] as const) {
      const node = layer(wrapper, name)!;
      expect(node.style.opacity).toBe('0.55');
      expect(node.className).toContain('bg-well');
    }
    const group = wrapper.querySelector('[data-playing-range-layers]') as HTMLElement;
    expect(group.className).toContain('overflow-clip');
    expect(group).toHaveAttribute('aria-hidden', 'true');
    const order = Array.from(wrapper.querySelector('[data-plot]')!.children);
    const canvas = order.findIndex((node) => node.tagName === 'CANVAS');
    const layers = order.indexOf(group);
    const firstEdge = order.findIndex((node) => node.hasAttribute('data-band-edge'));
    const firstLabel = order.findIndex((node) => node.hasAttribute('data-band-label'));
    expect(canvas).toBeLessThan(layers);
    expect(layers).toBeLessThan(firstEdge);
    expect(layers).toBeLessThan(firstLabel);
  });

  it('adds the caption sentence, and only with the overlay', async () => {
    const { wrapper } = await renderWell({ playingBand: HIGH });
    expect(wrapper.querySelector('[data-caption]')!.textContent).toBe(`${spectrogramCaption(CAPTION, 'hero', matrix)} ${DIMMED_CAPTION}`);
    expect(DIMMED_CAPTION).toBe('Dimmed frequencies are not playing.');
    expect(spectrogramCaption(CAPTION, 'hero', matrix, { playingBand: null })).toBe(spectrogramCaption(CAPTION, 'hero', matrix));
  });

  it('draws no layer and no sentence without playingBand, or with null', async () => {
    const without = await renderWell();
    expect(without.wrapper.querySelector('[data-playing-range]')).toBeNull();
    expect(without.wrapper.querySelector('[data-caption]')!.textContent).not.toContain('Dimmed');
    without.unmount();
    const withNull = await renderWell({ playingBand: null });
    expect(withNull.wrapper.querySelector('[data-playing-range]')).toBeNull();
    expect(withNull.wrapper.querySelector('[data-caption]')!.textContent).not.toContain('Dimmed');
  });

  it('does not change the picture: the canvas is drawn the same way with and without the overlay', async () => {
    const without = await renderWell();
    const callsWithout = drawImage.mock.calls.map((call) => call.slice(1));
    without.unmount();
    drawImage.mockClear();
    const withOverlay = await renderWell({ playingBand: HIGH });
    const callsWith = drawImage.mock.calls.map((call) => call.slice(1));
    expect(callsWith).toEqual(callsWithout);
    expect((withOverlay.wrapper.querySelector('canvas') as HTMLCanvasElement).style.opacity).toBe('');
  });

  it('draws a hairline at 50, 800, 2000 and 7000 Hz, and none at or above the Nyquist', async () => {
    const { wrapper, unmount } = await renderWell();
    const edges = Array.from(wrapper.querySelectorAll<HTMLElement>('[data-band-edge]')).map((node) => node.style.bottom);
    expect(edges).toEqual([50, 800, 2000, 7000].map((hz) => `${(hz / NYQUIST) * 100}%`));
    unmount();
    // A band that reaches the Nyquist (here the top of the 16 kHz clip's range) draws no hairline at 8 kHz.
    const reaching = await renderWell({ bands: [{ id: 'top', label: 'Top', lowHz: 2000, highHz: NYQUIST }] });
    const reachingEdges = Array.from(reaching.wrapper.querySelectorAll<HTMLElement>('[data-band-edge]')).map((node) => node.style.bottom);
    expect(reachingEdges).toEqual([`${(2000 / NYQUIST) * 100}%`]);
  });

  it('covers nothing above a band that reaches the Nyquist, and nothing below a band that starts at 0', () => {
    expect(playingRangeCover({ lowHz: 2000, highHz: NYQUIST }, NYQUIST)).toEqual({ below: 25, above: 0 });
    expect(playingRangeCover({ lowHz: 0, highHz: 2000 }, NYQUIST)).toEqual({ below: 0, above: 75 });
    expect(playingRangeCover({ lowHz: 2000, highHz: 20000 }, NYQUIST).above).toBe(0);
    expect(playingRangeCover({ lowHz: 2000, highHz: 7000 }, 0)).toEqual({ below: 0, above: 0 });
  });
});
