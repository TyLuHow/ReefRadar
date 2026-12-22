/**
 * The Web Audio playback engine (DS-05, 04-14). One AudioContext is the clock for every playhead.
 *
 * Rules the engine enforces:
 *  - No AudioContext exists until the first `play` call, and that call must be inside a user gesture
 *    (a press): the context is created and resumed synchronously, before any await, so the browser's
 *    autoplay policy sees the gesture (T-04-14 trust boundary; Safari needs this too).
 *  - Several clips start together from one `start(when, offset)`, each into its own GainNode, so
 *    they stay sample-aligned by construction.
 *  - Clips of unequal length are rejected with UnequalLengthError, never stretched or padded.
 *  - Only the bytes of real recordings handed to `load` are ever played. The engine synthesises no
 *    audio of its own: the only nodes it adds are gain and biquad filter nodes (never an
 *    OscillatorNode, never a generated buffer).
 *  - Band isolation (LISTEN-04, 07-01): `setBand(edges)` plays the recording through a band-pass at the
 *    band's edges, built by `buildBandGraph` (four biquads, 24 dB per octave per edge); `setBand(null)`
 *    plays the unfiltered recording through the bypass branch alone, set exactly to 1 with the filter
 *    chain disconnected. The band graph is built only once a band is first asked for, so a player that
 *    never filters keeps the plain source -> gain -> destination path.
 *
 * Priming (07-04, LISTEN-09): `prime()` does only the gesture-bound part of a play (create the context and
 * start resuming it, synchronously) so a press that arrives before the recording's bytes still satisfies
 * the autoplay rule; the decode and the start can follow later. `play` primes first, before it checks that
 * a recording is loaded, so even a rejected play has satisfied the gesture rule. `contextState()` reports
 * what the browser did with it ("suspended" means the browser blocked the sound).
 *
 * `load` keeps a private copy of the bytes (decodeAudioData detaches the buffer it is given, and the
 * caller's copy belongs to useClipSpectrogram). Decoding happens at the first `play`, once the
 * context exists, and is cached per id.
 */

import type { BandEdges } from './band-table';

/** Two decoded clips may differ by this many seconds before they count as unequal (resampling rounding). */
const LENGTH_TOLERANCE_S = 0.01;
/** Gain smoothing time constant: about 50 ms to settle. This is audio de-zippering, not motion. */
const GAIN_TIME_CONSTANT_S = 0.015;
/** A smoothed parameter counts as settled after five time constants (about 75 ms). */
const BAND_SETTLE_S = 5 * GAIN_TIME_CONSTANT_S;

/**
 * Web Audio's lowpass and highpass `Q` is in decibels, not the linear Q of the textbooks (RESEARCH
 * Pitfall 4). A 4th-order Butterworth edge is two biquads of the same type with linear Q 0.5412 and
 * 1.3066, which are about -5.33 dB and +2.32 dB.
 */
export const BUTTERWORTH4_Q_DB: readonly [number, number] = [20 * Math.log10(0.5412), 20 * Math.log10(1.3066)];

export interface BandGraph {
  /**
   * Plays only `edges` (a band-pass), or the whole recording for null. Gains ramp with the engine's 15 ms
   * time constant; the idle branch is disconnected once the ramp has settled. `at` is the context time
   * the change starts (defaults to the context's current time).
   */
  setBand(edges: BandEdges | null, at?: number): void;
  /** Applies a band at once, with no ramp. For a graph nothing is playing through yet. */
  snap(edges: BandEdges | null): void;
  /** The band being applied, or null for the unfiltered recording. */
  band(): BandEdges | null;
  /** Cancels any pending settle and disconnects every node this graph made. */
  disconnect(): void;
}

function exactly(param: AudioParam, value: number, at: number): void {
  param.cancelScheduledValues(at);
  param.setValueAtTime(value, at);
}

/**
 * The band graph as a pure builder, shared by the engine and the offline filter test (RESEARCH Pattern 1):
 * `input` feeds a `bypass` gain straight to `output`, and, only while a band is set, a chain highpass,
 * highpass (both at the band's low edge) then lowpass, lowpass (both at its high edge) into a `bandOut`
 * gain that also feeds `output`. With no band, `bypass` is exactly 1 and the filter chain is
 * disconnected, so the unfiltered branch is bit-identical to the source.
 */
export function buildBandGraph(ctx: BaseAudioContext, input: AudioNode, output: AudioNode): BandGraph {
  const bypass = ctx.createGain();
  const bandOut = ctx.createGain();
  bypass.gain.value = 1;
  bandOut.gain.value = 0;
  input.connect(bypass);
  bypass.connect(output);
  bandOut.connect(output);

  const edge = (type: 'highpass' | 'lowpass'): BiquadFilterNode[] =>
    BUTTERWORTH4_Q_DB.map((q) => {
      const node = ctx.createBiquadFilter();
      node.type = type;
      node.Q.value = q;
      return node;
    });
  const highpasses = edge('highpass');
  const lowpasses = edge('lowpass');
  const chain = [...highpasses, ...lowpasses];
  for (let index = 0; index < chain.length - 1; index++) chain[index].connect(chain[index + 1]);
  chain[chain.length - 1].connect(bandOut);

  let current: BandEdges | null = null;
  let chainConnected = false;
  let idleTimer: ReturnType<typeof setTimeout> | undefined;

  function connectChain(): void {
    if (chainConnected) return;
    input.connect(chain[0]);
    chainConnected = true;
  }

  function disconnectChain(): void {
    if (!chainConnected) return;
    input.disconnect(chain[0]);
    chainConnected = false;
  }

  function setFrequencies(edges: BandEdges, at: number, smooth: boolean): void {
    for (const node of highpasses) {
      if (smooth) node.frequency.setTargetAtTime(edges.lowHz, at, GAIN_TIME_CONSTANT_S);
      else node.frequency.value = edges.lowHz;
    }
    for (const node of lowpasses) {
      if (smooth) node.frequency.setTargetAtTime(edges.highHz, at, GAIN_TIME_CONSTANT_S);
      else node.frequency.value = edges.highHz;
    }
  }

  function cancelIdle(): void {
    clearTimeout(idleTimer);
    idleTimer = undefined;
  }

  function snap(edges: BandEdges | null): void {
    cancelIdle();
    const at = ctx.currentTime;
    current = edges ? { lowHz: edges.lowHz, highHz: edges.highHz } : null;
    if (edges) {
      setFrequencies(edges, at, false);
      connectChain();
      exactly(bypass.gain, 0, at);
      exactly(bandOut.gain, 1, at);
    } else {
      exactly(bypass.gain, 1, at);
      exactly(bandOut.gain, 0, at);
      disconnectChain();
    }
  }

  function setBand(edges: BandEdges | null, at: number = ctx.currentTime): void {
    cancelIdle();
    // Drop a pinning event still scheduled by the previous call, so it cannot land after this change.
    bypass.gain.cancelScheduledValues(at);
    bandOut.gain.cancelScheduledValues(at);
    if (edges) {
      // A chain that is already carrying sound sweeps to the new edges; an idle one just takes them.
      setFrequencies(edges, at, chainConnected);
      connectChain();
      current = { lowHz: edges.lowHz, highHz: edges.highHz };
      bypass.gain.setTargetAtTime(0, at, GAIN_TIME_CONSTANT_S);
      bandOut.gain.setTargetAtTime(1, at, GAIN_TIME_CONSTANT_S);
      // Once settled, pin both exactly (a smoothed gain never lands on its target).
      exactly(bypass.gain, 0, at + BAND_SETTLE_S);
      exactly(bandOut.gain, 1, at + BAND_SETTLE_S);
      return;
    }
    current = null;
    bypass.gain.setTargetAtTime(1, at, GAIN_TIME_CONSTANT_S);
    bandOut.gain.setTargetAtTime(0, at, GAIN_TIME_CONSTANT_S);
    // The unfiltered branch must be exactly 1, not asymptotically: pin it once the ramp has settled.
    exactly(bypass.gain, 1, at + BAND_SETTLE_S);
    exactly(bandOut.gain, 0, at + BAND_SETTLE_S);
    // Never rewire while the ramp runs; drop the idle filter chain after it has settled.
    idleTimer = setTimeout(() => {
      idleTimer = undefined;
      if (current === null) disconnectChain();
    }, BAND_SETTLE_S * 1000 + 20);
  }

  function disconnect(): void {
    cancelIdle();
    disconnectChain();
    for (const node of chain) node.disconnect();
    bypass.disconnect();
    bandOut.disconnect();
    try {
      input.disconnect(bypass);
    } catch {
      // already disconnected
    }
    current = null;
  }

  return { setBand, snap, band: () => (current ? { ...current } : null), disconnect };
}

export class UnequalLengthError extends Error {
  readonly durations: Record<string, number>;
  constructor(durations: Record<string, number>) {
    super('The recordings are not the same length, so they cannot be played in sync.');
    this.name = 'UnequalLengthError';
    this.durations = durations;
  }
}

type AudioContextConstructor = new () => AudioContext;

function audioContextConstructor(): AudioContextConstructor | null {
  if (typeof window === 'undefined') return null;
  const scope = window as unknown as { AudioContext?: AudioContextConstructor; webkitAudioContext?: AudioContextConstructor };
  return scope.AudioContext ?? scope.webkitAudioContext ?? null;
}

/** True when this browser has Web Audio (AudioContext or the older webkitAudioContext). */
export function isAudioSupported(): boolean {
  return audioContextConstructor() !== null;
}

/**
 * Equal-power crossfade gains for slider position x in [0, 1]: a = cos(x pi/2), b = sin(x pi/2),
 * so a^2 + b^2 = 1 and the loudness stays level through the middle. The ends are exact.
 */
export function equalPowerGains(x: number): { a: number; b: number } {
  if (!Number.isFinite(x) || x <= 0) return { a: 1, b: 0 };
  if (x >= 1) return { a: 0, b: 1 };
  return { a: Math.cos((x * Math.PI) / 2), b: Math.sin((x * Math.PI) / 2) };
}

/**
 * Mix gains for `count` clips at one position x in [0, 1] along a track with a point per clip (07-22, LISTEN-05,
 * UI-SPEC A-01). Linear gains in clip order, each in [0, 1], so a mix never plays a clip louder than itself.
 *
 * - One clip: [1]. Two clips: the equal-power pair, exactly `equalPowerGains(x)` as [a, b].
 * - Three clips: A alone at 0, B alone at 0.5, C alone at 1. Below 0.5 A and B blend with
 *   `equalPowerGains(2x)`; from 0.5 up B and C blend with `equalPowerGains(2x - 1)`. Only neighbours ever
 *   blend, so A and C are never both above zero, and the two that sound satisfy g1^2 + g2^2 = 1.
 * - More than three: one-hot on the nearest point (the ladder's rungs; a blend has no meaning there).
 *
 * A position that is not a number reads as 0 (clip A); outside [0, 1] it clamps to the ends. The level-matching
 * factor is not applied here: the transport multiplies it in, once per clip.
 */
export function mixGainsN(count: number, x: number): number[] {
  if (!Number.isFinite(count) || count < 1) return [];
  if (count === 1) return [1];
  if (count === 2) {
    const { a, b } = equalPowerGains(x);
    return [a, b];
  }
  const position = Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0;
  if (count === 3) {
    if (position < 0.5) {
      const { a, b } = equalPowerGains(position * 2);
      return [a, b, 0];
    }
    const { a, b } = equalPowerGains(position * 2 - 1);
    return [0, a, b];
  }
  const nearest = Math.round(position * (count - 1));
  return Array.from({ length: count }, (_, index) => (index === nearest ? 1 : 0));
}

export interface PlayOptions {
  /** Which loaded clips to play together. */
  ids: string[];
  /** Start position in seconds; absent resumes from the paused position (or 0 after the end). */
  offset?: number;
  /** Linear gain per id; absent ids play at 1. */
  gains?: Record<string, number>;
}

export interface AudioEngine {
  /**
   * Creates the AudioContext if there is none and starts resuming it if it is suspended, synchronously and
   * without awaiting. Call inside a user gesture. Idempotent. Starts no sound.
   */
  prime: () => void;
  /** The AudioContext's state, or "none" before the first prime or play (and after dispose). */
  contextState: () => AudioContextState | 'none';
  /** Keeps a private copy of a real recording's bytes. Decoded at the first play. */
  load: (id: string, arrayBuffer: ArrayBuffer) => void;
  /**
   * Starts the clips together. Call inside a user gesture. Resolves true once audio is running and
   * false if a pause, seek-to-end or dispose cancelled it while decoding. Rejects with
   * UnequalLengthError (nothing started) or an Error for an unknown id or a decode failure.
   */
  play: (options: PlayOptions) => Promise<boolean>;
  pause: () => void;
  /** Moves to `seconds` (clamped to the clip); restarts the sources in place while playing. */
  seek: (seconds: number) => void;
  /** Seconds into the clip: context time based while playing, the held offset while paused. */
  position: () => number;
  /** Clip length in seconds once decoded; 0 before the first play. */
  duration: () => number;
  isPlaying: () => boolean;
  /** Smoothly moves each id's gain. Remembered, so it also applies to the next play. */
  setGains: (gains: Record<string, number>) => void;
  /**
   * Plays only `edges` (a band-pass of 4th-order Butterworth edges), or the unfiltered recording for
   * null. Remembered, so it also applies to the next play; applied at once when a context exists.
   */
  setBand: (edges: BandEdges | null) => void;
  /**
   * The band the engine is applying (or will apply at the next play), or null for the unfiltered recording.
   * The same object is returned until the band changes, so it is safe as an external-store snapshot.
   */
  band: () => BandEdges | null;
  /** Called after every change of `band()`. Returns an unsubscribe function. */
  onBandChange: (callback: () => void) => () => void;
  /** Called once when playback reaches the end. Returns an unsubscribe function. */
  onEnded: (callback: () => void) => () => void;
  /** Stops audio, closes the context and forgets every clip. The engine can be loaded again afterwards. */
  dispose: () => void;
}

export interface AudioEngineOptions {
  /** Test seam: builds the context. Defaults to AudioContext / webkitAudioContext. */
  contextFactory?: () => AudioContext;
}

interface ActiveSource {
  id: string;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export function createAudioEngine(options: AudioEngineOptions = {}): AudioEngine {
  let ctx: AudioContext | null = null;
  const raw = new Map<string, ArrayBuffer>();
  const decoded = new Map<string, AudioBuffer>();
  const gainValues: Record<string, number> = {};
  const endedListeners = new Set<() => void>();
  const bandListeners = new Set<() => void>();

  /** The band asked for, remembered like gains. */
  let wantedBand: BandEdges | null = null;
  /** The shared bus every source's gain feeds once the band graph exists; null until a band is first asked for. */
  let bus: GainNode | null = null;
  let graph: BandGraph | null = null;

  let active: ActiveSource[] = [];
  let activeIds: string[] = [];
  let playing = false;
  let startedAt = 0;
  let offset = 0;
  let clipDuration = 0;
  /** Bumped by pause, dispose and every new play, so a play still decoding can tell it was cancelled. */
  let token = 0;

  function createContext(): AudioContext {
    if (options.contextFactory) return options.contextFactory();
    const Constructor = audioContextConstructor();
    if (!Constructor) throw new Error('This browser cannot play audio.');
    return new Constructor();
  }

  /**
   * Builds the band graph on first need and moves every sounding source onto the bus. The new route
   * (gain -> bus -> bypass at exactly 1 -> destination) is the same signal at unity, so the swap is silent.
   */
  function ensureGraph(context: AudioContext): BandGraph {
    if (graph) return graph;
    const input = context.createGain();
    bus = input;
    graph = buildBandGraph(context, input, context.destination);
    for (const { gain } of active) {
      gain.connect(input);
      gain.disconnect(context.destination);
    }
    return graph;
  }

  function applyBand(): void {
    const context = ctx;
    if (!context) return;
    if (!graph && wantedBand === null) return;
    const target = ensureGraph(context);
    // With nothing sounding there is nothing to smooth: take the band at once, so the first sample is filtered.
    if (playing) target.setBand(wantedBand);
    else target.snap(wantedBand);
  }

  function gainFor(id: string): number {
    return gainValues[id] ?? 1;
  }

  function position(): number {
    if (!playing || !ctx) return offset;
    const elapsed = ctx.currentTime - startedAt + offset;
    return Math.min(Math.max(elapsed, 0), clipDuration || elapsed);
  }

  function stopSources(): void {
    for (const { source, gain } of active) {
      source.onended = null;
      try {
        source.stop();
      } catch {
        // already stopped
      }
      source.disconnect();
      gain.disconnect();
    }
    active = [];
  }

  function finish(): void {
    stopSources();
    playing = false;
    offset = clipDuration;
    for (const callback of [...endedListeners]) callback();
  }

  function startSources(from: number): void {
    const context = ctx;
    if (!context) return;
    const when = context.currentTime;
    // A band asked for before the first play is in place before the first sample.
    if (!graph && wantedBand !== null) ensureGraph(context).snap(wantedBand);
    const next: ActiveSource[] = [];
    for (const id of activeIds) {
      const buffer = decoded.get(id);
      if (!buffer) continue;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = gainFor(id);
      source.connect(gain);
      gain.connect(bus ?? context.destination);
      next.push({ id, source, gain });
    }
    // One start time for all of them: they begin on the same sample frame.
    next.forEach(({ source }, index) => {
      if (index === 0) {
        source.onended = () => {
          if (playing) finish();
        };
      }
      source.start(when, from);
    });
    active = next;
    startedAt = when;
    offset = from;
    playing = true;
  }

  /** The gesture-bound part of a play: make the context and start resuming it, synchronously. */
  function primeContext(): { context: AudioContext; resume: Promise<void> } {
    const context = ctx ?? (ctx = createContext());
    const resume = context.state === 'suspended' ? context.resume() : Promise.resolve();
    // A refused resume is reported through contextState (still "suspended"), and a play that throws before it
    // awaits the resume must not leave it unhandled.
    resume.catch(() => undefined);
    return { context, resume };
  }

  function prime(): void {
    primeContext();
  }

  async function play({ ids, offset: requested, gains }: PlayOptions): Promise<boolean> {
    // Synchronous, before any await or check: the user gesture must still be live here.
    const { context, resume } = primeContext();
    if (ids.length === 0) throw new Error('Nothing to play.');
    for (const id of ids) {
      if (!raw.has(id) && !decoded.has(id)) throw new Error(`No recording is loaded for "${id}".`);
    }
    if (playing) return true;

    const myToken = ++token;
    if (gains) Object.assign(gainValues, gains);

    const decodeJobs = ids.map(async (id) => {
      const cached = decoded.get(id);
      if (cached) return cached;
      const bytes = raw.get(id) as ArrayBuffer;
      const buffer = await context.decodeAudioData(bytes.slice(0));
      decoded.set(id, buffer);
      return buffer;
    });
    const buffers = await Promise.all([...decodeJobs, resume]).then((results) => results.slice(0, ids.length) as AudioBuffer[]);
    if (myToken !== token || ctx !== context) return false;

    const durations: Record<string, number> = {};
    ids.forEach((id, index) => {
      durations[id] = buffers[index].duration;
    });
    const lengths = Object.values(durations);
    if (Math.max(...lengths) - Math.min(...lengths) > LENGTH_TOLERANCE_S) throw new UnequalLengthError(durations);

    clipDuration = Math.min(...lengths);
    activeIds = ids;
    let from = requested ?? offset;
    if (!Number.isFinite(from) || from < 0 || from >= clipDuration) from = 0;
    startSources(from);
    return true;
  }

  function pause(): void {
    token++;
    if (!playing) return;
    const held = position();
    stopSources();
    playing = false;
    offset = held;
  }

  function seek(seconds: number): void {
    const limit = clipDuration || Math.max(seconds, 0);
    const target = Math.min(Math.max(Number.isFinite(seconds) ? seconds : 0, 0), limit);
    if (!playing) {
      offset = target;
      return;
    }
    if (target >= clipDuration) {
      finish();
      return;
    }
    stopSources();
    startSources(target);
  }

  function setGains(gains: Record<string, number>): void {
    Object.assign(gainValues, gains);
    if (!ctx) return;
    for (const { id, gain } of active) {
      const value = gains[id];
      if (value !== undefined) gain.gain.setTargetAtTime(value, ctx.currentTime, GAIN_TIME_CONSTANT_S);
    }
  }

  function changeBand(next: BandEdges | null): void {
    const same = next === null ? wantedBand === null : wantedBand !== null && wantedBand.lowHz === next.lowHz && wantedBand.highHz === next.highHz;
    if (same) return;
    wantedBand = next ? { lowHz: next.lowHz, highHz: next.highHz } : null;
    for (const callback of [...bandListeners]) callback();
  }

  function setBand(edges: BandEdges | null): void {
    changeBand(edges);
    // Applied even when the value did not change: a context made since may not have the graph yet.
    applyBand();
  }

  function onBandChange(callback: () => void): () => void {
    bandListeners.add(callback);
    return () => {
      bandListeners.delete(callback);
    };
  }

  function onEnded(callback: () => void): () => void {
    endedListeners.add(callback);
    return () => {
      endedListeners.delete(callback);
    };
  }

  function dispose(): void {
    token++;
    stopSources();
    playing = false;
    offset = 0;
    clipDuration = 0;
    activeIds = [];
    raw.clear();
    decoded.clear();
    for (const key of Object.keys(gainValues)) delete gainValues[key];
    endedListeners.clear();
    graph?.disconnect();
    graph = null;
    bus = null;
    changeBand(null);
    const closing = ctx;
    ctx = null;
    if (closing && typeof closing.close === 'function' && closing.state !== 'closed') void closing.close().catch(() => undefined);
  }

  return {
    prime,
    contextState: () => (ctx ? ctx.state : 'none'),
    load: (id, arrayBuffer) => {
      raw.set(id, arrayBuffer.slice(0));
      decoded.delete(id);
    },
    play,
    pause,
    seek,
    position,
    duration: () => clipDuration,
    isPlaying: () => playing,
    setGains,
    setBand,
    band: () => wantedBand,
    onBandChange,
    onEnded,
    dispose,
  };
}
