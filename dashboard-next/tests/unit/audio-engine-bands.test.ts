// @vitest-environment node
/**
 * The engine's band graph against a fake AudioContext (LISTEN-04, 07-05): the graph's shape, the filter
 * settings and the click-free ramps are pinned here; what the filters do to a real recording is proved
 * offline by tests/e2e/band-filter-offline.spec.ts. The fake extends the one in audio-engine.test.ts with
 * `createBiquadFilter` and records every connection, so "which nodes sit between the bus and the
 * destination" is read off the recorded graph, not assumed.
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { BUTTERWORTH4_Q_DB, buildBandGraph, createAudioEngine } from '@/features/instrument/audio-engine';

/** The engine's gain smoothing constant: every band change ramps with it. */
const GAIN_TIME_CONSTANT_S = 0.015;

class FakeParam {
  value = 1;
  targets: Array<{ value: number; time: number; constant: number }> = [];
  pins: Array<{ value: number; time: number }> = [];
  setTargetAtTime(value: number, time: number, constant: number) {
    this.targets.push({ value, time, constant });
  }
  setValueAtTime(value: number, time: number) {
    this.pins.push({ value, time });
  }
  cancelScheduledValues() {
    // pins already recorded stay recorded; the tests read the last pin at or before a time
  }
  /** The value this parameter holds once every scheduled pin up to `time` has happened. */
  settledAt(time: number): number {
    const done = this.pins.filter((pin) => pin.time <= time);
    return done.length > 0 ? done[done.length - 1].value : this.value;
  }
}

class FakeNode {
  readonly outputs = new Set<FakeNode>();
  disconnected = 0;
  connect(target: FakeNode) {
    this.outputs.add(target);
    return target;
  }
  disconnect(target?: FakeNode) {
    this.disconnected++;
    if (target) this.outputs.delete(target);
    else this.outputs.clear();
  }
}

class FakeGain extends FakeNode {
  gain = new FakeParam();
}

class FakeBiquad extends FakeNode {
  type = 'lowpass';
  frequency = new FakeParam();
  Q = new FakeParam();
}

class FakeSource extends FakeNode {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  start() {}
  stop() {}
}

function makeContext() {
  const created = { sources: [] as FakeSource[], gains: [] as FakeGain[], biquads: [] as FakeBiquad[] };
  const destination = new FakeNode();
  const ctx = {
    currentTime: 0,
    state: 'suspended' as string,
    destination,
    resume: vi.fn(async () => {
      ctx.state = 'running';
    }),
    close: vi.fn(async () => {
      ctx.state = 'closed';
    }),
    decodeAudioData: vi.fn(async (bytes: ArrayBuffer) => ({ duration: new DataView(bytes).getUint32(0) / 1000 })),
    createBufferSource: () => {
      const source = new FakeSource();
      created.sources.push(source);
      return source;
    },
    createGain: () => {
      const gain = new FakeGain();
      created.gains.push(gain);
      return gain;
    },
    createBiquadFilter: () => {
      const biquad = new FakeBiquad();
      created.biquads.push(biquad);
      return biquad;
    },
  };
  return { ctx, created, destination };
}

function clipBytes(durationMs: number): ArrayBuffer {
  const bytes = new ArrayBuffer(16);
  new DataView(bytes).setUint32(0, durationMs);
  return bytes;
}

function setup() {
  const made = makeContext();
  const factory = vi.fn(() => made.ctx as unknown as AudioContext);
  const engine = createAudioEngine({ contextFactory: factory });
  return { ...made, factory, engine };
}

/** The bus: where the first source's gain feeds once the band graph exists (the engine reconnects it there). */
function findBus(created: ReturnType<typeof makeContext>['created']): FakeGain {
  const sourceGain = [...created.sources[0].outputs][0];
  const bus = sourceGain && [...sourceGain.outputs][0];
  if (!(bus instanceof FakeGain)) throw new Error('No bus gain was created.');
  return bus;
}

/** Every biquad that sound entering `bus` can pass through on its way to the destination. */
function biquadsBetween(bus: FakeNode, destination: FakeNode, created: ReturnType<typeof makeContext>['created']): FakeBiquad[] {
  return created.biquads.filter((biquad) => connected(bus, biquad) && connected(biquad, destination));
}

/** Is `to` reachable from `from` along recorded connections? */
function connected(from: FakeNode, to: FakeNode): boolean {
  const seen = new Set<FakeNode>();
  const walk = (node: FakeNode): boolean => {
    if (node === to) return true;
    if (seen.has(node)) return false;
    seen.add(node);
    return [...node.outputs].some(walk);
  };
  return walk(from);
}

afterEach(() => {
  vi.useRealTimers();
});

describe('the band graph with both bands on', () => {
  it('connects no BiquadFilterNode between the bus and the destination, and settles the bypass gain at exactly 1', async () => {
    vi.useFakeTimers();
    const { engine, created, destination, ctx } = setup();
    engine.load('a', clipBytes(30000));
    await engine.play({ ids: ['a'] });
    // Filter first, so the graph and its chain exist, then play both bands again.
    engine.setBand({ lowHz: 2000, highHz: 7000 });
    const bus = findBus(created);
    expect(biquadsBetween(bus, destination, created)).toHaveLength(4);
    ctx.currentTime = 1;
    engine.setBand(null);
    vi.advanceTimersByTime(500);

    expect(engine.band()).toBeNull();
    expect(created.biquads.length).toBe(4);
    expect(biquadsBetween(bus, destination, created)).toEqual([]);

    const bypass = [...bus.outputs].find((node): node is FakeGain => node instanceof FakeGain);
    expect(bypass).toBeDefined();
    expect(bypass?.outputs.has(destination)).toBe(true);
    // The ramp's last event pins the bypass to 1 exactly (a smoothed gain never lands on its target).
    expect(bypass?.gain.settledAt(1 + 5 * GAIN_TIME_CONSTANT_S)).toBe(1);
  });

  it('builds no filter nodes at all for an engine that never asks for a band', async () => {
    const { engine, created } = setup();
    engine.load('a', clipBytes(30000));
    engine.setBand(null);
    await engine.play({ ids: ['a'] });
    expect(created.biquads).toHaveLength(0);
  });
});

describe('the band graph with one band', () => {
  it('makes two highpass at the low edge and two lowpass at the high edge, in series, with the Butterworth Q values', async () => {
    const { engine, created } = setup();
    engine.load('a', clipBytes(30000));
    await engine.play({ ids: ['a'] });
    engine.setBand({ lowHz: 2000, highHz: 7000 });

    expect(created.biquads.map((biquad) => biquad.type)).toEqual(['highpass', 'highpass', 'lowpass', 'lowpass']);
    const frequencyOf = (biquad: FakeBiquad) => biquad.frequency.value;
    expect(created.biquads.map(frequencyOf)).toEqual([2000, 2000, 7000, 7000]);
    // Web Audio's Q is in dB: 20 log10 of 0.5412 and 1.3066, first section then second, on each edge.
    expect(BUTTERWORTH4_Q_DB[0]).toBeCloseTo(-5.33, 2);
    expect(BUTTERWORTH4_Q_DB[1]).toBeCloseTo(2.32, 2);
    expect(created.biquads.map((biquad) => biquad.Q.value)).toEqual([BUTTERWORTH4_Q_DB[0], BUTTERWORTH4_Q_DB[1], BUTTERWORTH4_Q_DB[0], BUTTERWORTH4_Q_DB[1]]);

    // Series: highpass -> highpass -> lowpass -> lowpass, and only the last feeds the band output.
    const [hp1, hp2, lp1, lp2] = created.biquads;
    expect([...hp1.outputs]).toEqual([hp2]);
    expect([...hp2.outputs]).toEqual([lp1]);
    expect([...lp1.outputs]).toEqual([lp2]);
    expect([...lp2.outputs]).toHaveLength(1);
    expect([...lp2.outputs][0]).toBeInstanceOf(FakeGain);
  });

  it('ramps the bypass to 0 and the band output to 1 with the 15 ms time constant', async () => {
    const { engine, created, ctx, destination } = setup();
    engine.load('a', clipBytes(30000));
    await engine.play({ ids: ['a'] });
    ctx.currentTime = 2;
    engine.setBand({ lowHz: 50, highHz: 800 });

    const bus = findBus(created);
    const bypass = [...bus.outputs].find((node): node is FakeGain => node instanceof FakeGain && node.outputs.has(destination));
    const bandOut = [...created.biquads[3].outputs][0] as FakeGain;
    expect(bypass).toBeDefined();
    expect(bypass?.gain.targets).toEqual([{ value: 0, time: 2, constant: GAIN_TIME_CONSTANT_S }]);
    expect(bandOut.gain.targets).toEqual([{ value: 1, time: 2, constant: GAIN_TIME_CONSTANT_S }]);
    // Pinned exactly once the ramp has settled.
    expect(bypass?.gain.settledAt(2 + 5 * GAIN_TIME_CONSTANT_S)).toBe(0);
    expect(bandOut.gain.settledAt(2 + 5 * GAIN_TIME_CONSTANT_S)).toBe(1);

    // And a change to the other band sweeps the same chain with the same constant.
    ctx.currentTime = 3;
    engine.setBand({ lowHz: 2000, highHz: 7000 });
    expect(created.biquads).toHaveLength(4);
    expect(created.biquads.map((biquad) => biquad.frequency.targets.map((target) => target.constant))).toEqual([
      [GAIN_TIME_CONSTANT_S],
      [GAIN_TIME_CONSTANT_S],
      [GAIN_TIME_CONSTANT_S],
      [GAIN_TIME_CONSTANT_S],
    ]);
    expect(created.biquads.map((biquad) => biquad.frequency.targets[0].value)).toEqual([2000, 2000, 7000, 7000]);
  });
});

describe('a band chosen before the first play', () => {
  it('is remembered without making a context, and applied before the first sample when the press creates one', async () => {
    const { engine, created, factory, destination } = setup();
    engine.load('a', clipBytes(30000));
    engine.setBand({ lowHz: 2000, highHz: 7000 });
    expect(factory).not.toHaveBeenCalled();
    expect(engine.band()).toEqual({ lowHz: 2000, highHz: 7000 });

    await engine.play({ ids: ['a'] });
    expect(factory).toHaveBeenCalledTimes(1);
    expect(created.biquads.map((biquad) => biquad.frequency.value)).toEqual([2000, 2000, 7000, 7000]);

    // Taken at once, not ramped: the unfiltered recording never leaks into the first milliseconds.
    const bus = findBus(created);
    const bypass = [...bus.outputs].find((node): node is FakeGain => node instanceof FakeGain && node.outputs.has(destination));
    expect(bypass?.gain.settledAt(0)).toBe(0);
    expect(bypass?.gain.targets).toEqual([]);
    // The source reaches the destination only through the bus and the filter chain.
    expect(created.gains.some((gain) => gain.outputs.has(destination) && !connected(bus, gain) && gain !== bus)).toBe(false);
    expect(connected(created.sources[0], created.biquads[3])).toBe(true);
  });
});

describe('per-clip gains with a band set', () => {
  it('still multiply into each source gain, ahead of the band stage', async () => {
    const { engine, created, ctx } = setup();
    engine.load('a', clipBytes(30000));
    engine.load('b', clipBytes(30000));
    engine.setBand({ lowHz: 50, highHz: 800 });
    await engine.play({ ids: ['a', 'b'], gains: { a: 0.25, b: 0.75 } });

    const bus = findBus(created);
    const sourceGains = created.sources.map((source) => [...source.outputs][0] as FakeGain);
    expect(sourceGains.map((gain) => gain.gain.value)).toEqual([0.25, 0.75]);
    for (const gain of sourceGains) expect([...gain.outputs]).toEqual([bus]);

    ctx.currentTime = 4;
    engine.setGains({ a: 0.5 });
    expect(sourceGains[0].gain.targets).toEqual([{ value: 0.5, time: 4, constant: GAIN_TIME_CONSTANT_S }]);
    expect(sourceGains[1].gain.targets).toEqual([]);
  });
});

describe('dispose', () => {
  it('disconnects the whole band graph and forgets the band', async () => {
    const { engine, created, destination } = setup();
    engine.load('a', clipBytes(30000));
    engine.setBand({ lowHz: 2000, highHz: 7000 });
    await engine.play({ ids: ['a'] });
    const bus = findBus(created);
    expect(biquadsBetween(bus, destination, created)).toHaveLength(4);

    engine.dispose();
    for (const biquad of created.biquads) {
      expect(biquad.disconnected).toBeGreaterThan(0);
      expect(biquad.outputs.size).toBe(0);
    }
    expect(biquadsBetween(bus, destination, created)).toEqual([]);
    expect(bus.outputs.size).toBe(0);
    expect(engine.band()).toBeNull();
  });
});

describe('buildBandGraph on its own', () => {
  it('reports the band it applies and leaves the input connected only to the bypass for the unfiltered recording', () => {
    const { ctx, created } = makeContext();
    const input = new FakeGain();
    const output = new FakeNode();
    const graph = buildBandGraph(ctx as unknown as BaseAudioContext, input as unknown as AudioNode, output as unknown as AudioNode);

    graph.snap({ lowHz: 50, highHz: 800 });
    expect(graph.band()).toEqual({ lowHz: 50, highHz: 800 });
    expect(created.biquads.map((biquad) => biquad.frequency.value)).toEqual([50, 50, 800, 800]);

    graph.snap(null);
    expect(graph.band()).toBeNull();
    expect([...input.outputs]).toHaveLength(1);
    expect([...input.outputs].some((node) => node instanceof FakeBiquad)).toBe(false);
  });
});
