import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useTransport } from '@/features/instrument';
import { nowPlaying } from '@/features/instrument/now-playing';

/**
 * A press always counts (07-04, LISTEN-01 and LISTEN-09), through a fake AudioContext handed to useTransport's
 * contextFactory seam: a press before the bytes primes the engine and plays when they arrive; a browser that
 * keeps the context suspended is reported; one player sounds at a time. The clip bytes are a test-only
 * stand-in: the first four bytes are the length in milliseconds.
 */

class FakeSource {
  buffer: unknown = null;
  onended: (() => void) | null = null;
  started = false;
  connect = vi.fn();
  disconnect = vi.fn();
  start() {
    this.started = true;
  }
  stop() {
    // nothing to release
  }
}

function makeContext(options: { blocked?: boolean } = {}) {
  const sources: FakeSource[] = [];
  const ctx = {
    currentTime: 0,
    state: 'suspended' as string,
    destination: {},
    // A browser that blocks sound leaves resume() pending and the state suspended.
    resume: vi.fn(() =>
      options.blocked
        ? new Promise<void>(() => undefined)
        : Promise.resolve().then(() => {
            ctx.state = 'running';
          }),
    ),
    close: vi.fn(async () => undefined),
    decodeAudioData: vi.fn(async (bytes: ArrayBuffer) => ({ duration: new DataView(bytes).getUint32(0) / 1000 })),
    createBufferSource: () => {
      const source = new FakeSource();
      sources.push(source);
      return source;
    },
    createGain: () => ({ gain: { value: 1, setTargetAtTime: vi.fn() }, connect: vi.fn(), disconnect: vi.fn() }),
  };
  const factory = vi.fn(() => ctx as unknown as AudioContext);
  return { ctx, sources, factory };
}

function clipBytes(durationMs: number): ArrayBuffer {
  const bytes = new ArrayBuffer(16);
  new DataView(bytes).setUint32(0, durationMs);
  return bytes;
}

function mount(made: ReturnType<typeof makeContext>, initial: { buffer: ArrayBuffer | null; pressBeforeBytes?: boolean }) {
  const well = { current: { setPlayhead: vi.fn() } };
  const hook = renderHook(
    ({ buffer, pressBeforeBytes }: { buffer: ArrayBuffer | null; pressBeforeBytes: boolean }) =>
      useTransport({ clips: [{ id: 'a', buffer, durationS: 30 }], wells: [well], pressBeforeBytes, contextFactory: made.factory }),
    { initialProps: { pressBeforeBytes: false, ...initial } as { buffer: ArrayBuffer | null; pressBeforeBytes: boolean } },
  );
  return { hook, well };
}

beforeEach(() => {
  vi.stubGlobal('AudioContext', function AudioContextStub() {
    throw new Error('the test seam should have been used');
  });
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useTransport with pressBeforeBytes', () => {
  it('a press with no bytes yet shows loading and creates the context at once; the bytes then start the play by themselves', async () => {
    const made = makeContext();
    const { hook } = mount(made, { buffer: null, pressBeforeBytes: true });
    // Play is already usable before the bytes, and nothing made a context.
    expect(hook.result.current.status).toBe('idle');
    expect(made.factory).not.toHaveBeenCalled();

    act(() => hook.result.current.playPause());
    expect(hook.result.current.status).toBe('loading');
    // Created and resumed inside the press, with no bytes and no await.
    expect(made.factory).toHaveBeenCalledTimes(1);
    expect(made.ctx.resume).toHaveBeenCalledTimes(1);
    expect(made.sources).toHaveLength(0);

    await act(async () => hook.rerender({ buffer: clipBytes(30000), pressBeforeBytes: true }));
    expect(hook.result.current.status).toBe('playing');
    expect(made.factory).toHaveBeenCalledTimes(1);
    expect(made.sources).toHaveLength(1);
    expect(made.sources[0].started).toBe(true);
    hook.unmount();
  });

  it('pressing again while it is loading cancels the queue: nothing plays when the bytes arrive', async () => {
    const made = makeContext();
    const { hook } = mount(made, { buffer: null, pressBeforeBytes: true });
    act(() => hook.result.current.playPause());
    expect(hook.result.current.status).toBe('loading');
    act(() => hook.result.current.playPause());
    expect(hook.result.current.status).toBe('idle');

    await act(async () => hook.rerender({ buffer: clipBytes(30000), pressBeforeBytes: true }));
    expect(hook.result.current.status).toBe('idle');
    expect(made.sources).toHaveLength(0);
    hook.unmount();
  });

  it('bytes arriving with no press make no context and start nothing', async () => {
    const made = makeContext();
    const { hook } = mount(made, { buffer: null, pressBeforeBytes: true });
    await act(async () => hook.rerender({ buffer: clipBytes(30000), pressBeforeBytes: true }));
    expect(hook.result.current.status).toBe('idle');
    expect(made.factory).not.toHaveBeenCalled();
    expect(made.sources).toHaveLength(0);
    hook.unmount();
  });

  it('without pressBeforeBytes a null buffer is not pressable: loading, and a press does nothing', () => {
    const made = makeContext();
    const { hook } = mount(made, { buffer: null });
    expect(hook.result.current.status).toBe('loading');
    act(() => hook.result.current.playPause());
    expect(made.factory).not.toHaveBeenCalled();
    hook.unmount();
  });
});

describe('useTransport, sound that did not start', () => {
  it('a context still suspended one second after a press returns to idle with blocked, and the next press clears it', async () => {
    vi.useFakeTimers();
    const blocked = makeContext({ blocked: true });
    const { hook } = mount(blocked, { buffer: clipBytes(30000) });
    expect(hook.result.current.blocked).toBe(false);

    act(() => hook.result.current.playPause());
    expect(hook.result.current.status).toBe('loading');
    await act(async () => {
      vi.advanceTimersByTime(999);
    });
    expect(hook.result.current.status).toBe('loading');
    await act(async () => {
      vi.advanceTimersByTime(1);
    });
    expect(hook.result.current.status).toBe('idle');
    expect(hook.result.current.blocked).toBe(true);
    expect(blocked.sources).toHaveLength(0);

    // The browser lets it through this time (a fresh press): blocked clears at once.
    blocked.ctx.resume.mockImplementation(() =>
      Promise.resolve().then(() => {
        blocked.ctx.state = 'running';
      }),
    );
    await act(async () => hook.result.current.playPause());
    expect(hook.result.current.blocked).toBe(false);
    expect(hook.result.current.status).toBe('playing');
    hook.unmount();
  });

  it('a running context is not reported as blocked', async () => {
    vi.useFakeTimers();
    const made = makeContext();
    const { hook } = mount(made, { buffer: clipBytes(30000) });
    await act(async () => hook.result.current.playPause());
    expect(hook.result.current.status).toBe('playing');
    await act(async () => {
      vi.advanceTimersByTime(1500);
    });
    expect(hook.result.current.status).toBe('playing');
    expect(hook.result.current.blocked).toBe(false);
    hook.unmount();
  });

  it('pausing before the second is up leaves no pending check behind', async () => {
    vi.useFakeTimers();
    const made = makeContext();
    const { hook } = mount(made, { buffer: clipBytes(30000) });
    await act(async () => hook.result.current.playPause());
    await act(async () => hook.result.current.playPause());
    expect(hook.result.current.status).toBe('idle');
    expect(vi.getTimerCount()).toBe(0);
    hook.unmount();
  });
});

describe('useTransport, one player at a time', () => {
  it('starting the second player pauses the first and keeps its position', async () => {
    const first = makeContext();
    const second = makeContext();
    const a = mount(first, { buffer: clipBytes(30000) });
    const b = mount(second, { buffer: clipBytes(30000) });

    await act(async () => a.hook.result.current.playPause());
    expect(a.hook.result.current.status).toBe('playing');
    first.ctx.currentTime = 3;

    await act(async () => b.hook.result.current.playPause());
    expect(b.hook.result.current.status).toBe('playing');
    expect(a.hook.result.current.status).toBe('idle');
    expect(a.hook.result.current.positionS).toBeCloseTo(3, 6);
    expect(a.well.current.setPlayhead).toHaveBeenLastCalledWith(3);
    a.hook.unmount();
    b.hook.unmount();
  });

  it('a player that goes away gives up the output', async () => {
    const made = makeContext();
    const a = mount(made, { buffer: clipBytes(30000) });
    await act(async () => a.hook.result.current.playPause());
    expect(nowPlaying.owner()).not.toBeNull();
    a.hook.unmount();
    expect(nowPlaying.owner()).toBeNull();
  });

  it('pausing gives up the output, so the next press by the same player claims it again', async () => {
    const made = makeContext();
    const a = mount(made, { buffer: clipBytes(30000) });
    await act(async () => a.hook.result.current.playPause());
    expect(nowPlaying.owner()).not.toBeNull();
    await act(async () => a.hook.result.current.playPause());
    expect(a.hook.result.current.status).toBe('idle');
    expect(nowPlaying.owner()).toBeNull();
    a.hook.unmount();
  });
});
