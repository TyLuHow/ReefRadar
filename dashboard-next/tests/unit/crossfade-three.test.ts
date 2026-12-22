// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dbToLinear, equalPowerGains, mixGainsN, useTransport } from '@/features/instrument';

/**
 * The N-clip mix (07-22, LISTEN-05; UI-SPEC A-01, RESEARCH Pattern 2): one position x in [0, 1] along a
 * three-point track, A alone at 0, B alone at 0.5, C alone at 1, blending only neighbours with the
 * equal-power pair, so A and C never sound together. The hook multiplies each mix gain by that clip's one
 * level factor. The clip bytes are a test-only stand-in (the first four bytes are the length in ms) and the
 * AudioContext is a recording fake; nothing here is heard.
 */

const STEPS = Array.from({ length: 21 }, (_, i) => i * 0.05);

describe('mixGainsN', () => {
  it('one clip is always [1]', () => {
    for (const x of STEPS) expect(mixGainsN(1, x)).toEqual([1]);
  });

  it('two clips are exactly the equal-power pair [a, b]', () => {
    for (const x of STEPS) {
      const { a, b } = equalPowerGains(x);
      expect(mixGainsN(2, x)).toEqual([a, b]);
    }
  });

  it('three clips: A alone at 0, B alone at 0.5, C alone at 1, exactly', () => {
    expect(mixGainsN(3, 0)).toEqual([1, 0, 0]);
    expect(mixGainsN(3, 0.5)).toEqual([0, 1, 0]);
    expect(mixGainsN(3, 1)).toEqual([0, 0, 1]);
  });

  it('three clips: at every step of 0.05 A and C are never both above zero, and the two sounding clips are equal-power', () => {
    for (const x of STEPS) {
      const [a, b, c] = mixGainsN(3, x);
      expect(a > 0 && c > 0, `A and C both sound at x = ${x}`).toBe(false);
      const sounding = [a, b, c].filter((gain) => gain > 0);
      expect(sounding.length).toBeLessThanOrEqual(2);
      expect(sounding.reduce((sum, gain) => sum + gain * gain, 0)).toBeCloseTo(1, 9);
      // Below the middle only A and B sound, above it only B and C.
      if (x < 0.5) expect(c).toBe(0);
      if (x > 0.5) expect(a).toBe(0);
    }
  });

  it('three clips: the A to B blend is equalPowerGains(2x) and the B to C blend is equalPowerGains(2x - 1)', () => {
    const low = equalPowerGains(0.6);
    expect(mixGainsN(3, 0.3)).toEqual([low.a, low.b, 0]);
    const high = equalPowerGains(0.4);
    expect(mixGainsN(3, 0.7)[1]).toBeCloseTo(high.a, 12);
    expect(mixGainsN(3, 0.7)[2]).toBeCloseTo(high.b, 12);
  });

  it('four clips are one-hot on the nearest index; a position outside [0, 1] or not a number clamps to the ends', () => {
    expect(mixGainsN(4, 0)).toEqual([1, 0, 0, 0]);
    expect(mixGainsN(4, 1)).toEqual([0, 0, 0, 1]);
    expect(mixGainsN(4, 0.34)).toEqual([0, 1, 0, 0]);
    expect(mixGainsN(4, 0.67)).toEqual([0, 0, 1, 0]);
    expect(mixGainsN(4, -3)).toEqual([1, 0, 0, 0]);
    expect(mixGainsN(4, 9)).toEqual([0, 0, 0, 1]);
    expect(mixGainsN(3, Number.NaN)).toEqual([1, 0, 0]);
    expect(mixGainsN(0, 0.5)).toEqual([]);
  });

  it('no gain is ever above 1 or below 0 (a mix never makes a clip louder than its original)', () => {
    for (const count of [1, 2, 3, 4, 5]) {
      for (const x of STEPS) for (const gain of mixGainsN(count, x)) expect(gain >= 0 && gain <= 1).toBe(true);
    }
  });
});

// ---- the hook: gains handed to the engine ------------------------------------------------------------

interface GainNode {
  gain: { value: number; setTargetAtTime: ReturnType<typeof vi.fn> };
}

function makeContext() {
  const gains: GainNode[] = [];
  const ctx = {
    currentTime: 0,
    state: 'suspended' as string,
    destination: {},
    resume: vi.fn(() => Promise.resolve().then(() => void (ctx.state = 'running'))),
    close: vi.fn(async () => undefined),
    decodeAudioData: vi.fn(async (bytes: ArrayBuffer) => ({ duration: new DataView(bytes).getUint32(0) / 1000 })),
    createBufferSource: () => ({ buffer: null, onended: null, connect: vi.fn(), disconnect: vi.fn(), start: vi.fn(), stop: vi.fn() }),
    createGain: () => {
      const node = { gain: { value: 1, setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() };
      gains.push(node);
      return node;
    },
  };
  return { ctx, gains, factory: vi.fn(() => ctx as unknown as AudioContext) };
}

function clipBytes(durationMs: number): ArrayBuffer {
  const bytes = new ArrayBuffer(16);
  new DataView(bytes).setUint32(0, durationMs);
  return bytes;
}

const IDS = ['a', 'b', 'c', 'd'];

function mount(count: number, levelGainsDb: number[] | undefined) {
  const made = makeContext();
  const well = { current: { setPlayhead: vi.fn() } };
  const clips = IDS.slice(0, count).map((id) => ({ id, buffer: clipBytes(30000), durationS: 30 }));
  const hook = renderHook(() => useTransport({ clips, wells: [well], levelGainsDb, contextFactory: made.factory }));
  return { hook, made };
}

beforeEach(() => {
  // isAudioSupported() reads the global; the context itself comes from the factory seam.
  vi.stubGlobal('AudioContext', function AudioContextStub() {
    throw new Error('the test seam should have been used');
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
  vi.unstubAllGlobals();
});

const LEVELS = [-2.5, 0, -4.1, -1.2];
const factor = (i: number) => dbToLinear(LEVELS[i]);

describe('useTransport mix gains', () => {
  it('two clips: setMix keeps today values (equal-power pair times each level factor)', async () => {
    const { hook, made } = mount(2, LEVELS.slice(0, 2));
    act(() => hook.result.current.setMix(0.3));
    await act(async () => hook.result.current.playPause());
    const { a, b } = equalPowerGains(0.3);
    expect(made.gains.map((node) => node.gain.value)).toEqual([a * factor(0), b * factor(1)]);
    hook.unmount();
  });

  it('three clips: setMix is mixGainsN(3, x)[i] times that clip\'s level factor, before play and while playing', async () => {
    const { hook, made } = mount(3, LEVELS.slice(0, 3));
    act(() => hook.result.current.setMix(0.25));
    await act(async () => hook.result.current.playPause());
    const first = mixGainsN(3, 0.25);
    expect(made.gains.map((node) => node.gain.value)).toEqual(first.map((gain, i) => gain * factor(i)));

    act(() => hook.result.current.setMix(0.5));
    const values = made.gains.map((node) => node.gain.setTargetAtTime.mock.calls.at(-1)?.[0]);
    expect(values).toEqual([0, factor(1), 0]);
    hook.unmount();
  });

  it('three clips at x = 0, 0.5 and 1 sound one clip each at its own level factor', async () => {
    const { hook, made } = mount(3, LEVELS.slice(0, 3));
    await act(async () => hook.result.current.playPause());
    expect(made.gains).toHaveLength(3);
    for (const [x, index] of [[0, 0], [0.5, 1], [1, 2]] as const) {
      act(() => hook.result.current.setMix(x));
      const values = made.gains.map((node) => node.gain.setTargetAtTime.mock.calls.at(-1)?.[0] as number);
      values.forEach((value, i) => expect(value).toBeCloseTo(i === index ? factor(i) : 0, 12));
    }
    hook.unmount();
  });

  it('setMixGains([0, 1, 0, 0]) sounds only the second of four clips, times its level factor', async () => {
    const { hook, made } = mount(4, LEVELS);
    act(() => hook.result.current.setMixGains([0, 1, 0, 0]));
    await act(async () => hook.result.current.playPause());
    expect(made.gains.map((node) => node.gain.value)).toEqual([0, factor(1), 0, 0]);

    act(() => hook.result.current.setMixGains([0, 0, 0, 1]));
    const values = made.gains.map((node) => node.gain.setTargetAtTime.mock.calls.at(-1)?.[0]);
    expect(values).toEqual([0, 0, 0, factor(3)]);
    hook.unmount();
  });

  it('setMixGains never raises a clip above its original level: values clamp to [0, 1] and a missing or bad value is silent', async () => {
    const { hook, made } = mount(3, undefined);
    act(() => hook.result.current.setMixGains([5, -2]));
    await act(async () => hook.result.current.playPause());
    expect(made.gains.map((node) => node.gain.value)).toEqual([1, 0, 0]);
    hook.unmount();
  });
});
