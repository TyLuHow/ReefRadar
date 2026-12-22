'use client';

import { useCallback, useEffect, useId, useMemo, useRef, useState, useSyncExternalStore, type RefObject } from 'react';
import { useReducedMotion } from '@/features/ui';
import { createAudioEngine, isAudioSupported, mixGainsN, type AudioEngine } from './audio-engine';
import type { BandEdges } from './band-table';
import { dbToLinear } from './compare-math';
import { nowPlaying } from './now-playing';
import { createPlayheadClock } from './playhead-clock';
import type { SpectrogramHandle } from './Spectrogram';

/**
 * Glue between the audio engine, the playhead clock and the spectrogram wells (DS-05, DS-06, 04-14).
 *
 * The clock reads AudioContext time through the engine. Each tick writes the position to every well
 * through its imperative handle (`setPlayhead`), never through React state, so a frame does not
 * re-render anything. The only React state is `positionS` for the time readout, and it changes at
 * most once per whole second, or at once on seek, pause, end and when the clock resumes.
 *
 * Press before bytes (07-04, LISTEN-01 and LISTEN-09): with `pressBeforeBytes` a clip may arrive with a
 * null buffer (its bytes are still loading) and Play is already enabled. A press then primes the engine
 * (creates and resumes the AudioContext synchronously, inside the press), shows Loading and queues the
 * play; once the last buffer has been loaded into the engine the queued play runs by itself. Only a press
 * ever queues anything, so nothing starts on load, on a clip change or on a URL restore. A second press
 * while queued cancels the queue. The engine is keyed on the clip ids and durations, not on buffer
 * identity, so the context the press created survives the bytes arriving.
 *
 * One player at a time (07-04, UI-SPEC A-06): a press claims the page-wide now-playing owner, and the player
 * that held it is paused (its playhead stays where it was). The claim is released on pause, end and unmount.
 *
 * Blocked sound (07-04, LISTEN-09): one second after a press, if the browser still has the AudioContext
 * suspended, the transport returns to idle with `blocked: true` ("Sound did not start. Press play again.");
 * the next press clears it. Nothing ever starts without a press.
 *
 * Under reduced motion the clock steps four times a second, every 250 ms (no frame loop, no interpolation). The clock runs only while
 * playing, while the document is visible and, when `observe` is given, while that element is on
 * screen. Going off-screen pauses the clock, not the audio.
 */

export interface TransportClip {
  id: string;
  /**
   * The recording's bytes (useClipSpectrogram's `buffer`). The engine keeps its own copy. Null means the
   * bytes are still loading; it is only playable early with `pressBeforeBytes`.
   */
  buffer: ArrayBuffer | null;
  durationS: number;
}

export type TransportStatus = 'idle' | 'playing' | 'ended' | 'loading' | 'unsupported' | 'error';

export interface UseTransportOptions {
  /** One clip, or several of equal length played in sync. Memoise or keep stable where you can. */
  clips: TransportClip[];
  /** Wells whose playhead follows the clock. */
  wells: RefObject<SpectrogramHandle | null>[];
  /** Optional element (the wells' container). While it is off-screen the clock is paused. */
  observe?: RefObject<Element | null>;
  /**
   * 04-16: a level-matching gain in dB for each clip, in the same order as `clips`. Multiplied into
   * the clip's playback gain (with the crossfade gain when there are two clips). Only attenuation is
   * expected (0 or negative), so matching never plays a clip louder than its original. Absent means 0 dB.
   */
  levelGainsDb?: number[];
  /**
   * 07-01 (LISTEN-04): play only this pass band, through the engine's band-pass graph. Null or absent plays
   * the unfiltered recording. Keep it in step with the BandToggle selection (`bandEdgesForSelection`).
   */
  band?: BandEdges | null;
  /**
   * 07-04 (LISTEN-01): Play is enabled before the clips' bytes arrive; a press then primes the engine, shows
   * Loading and plays by itself once they are decoded. Default false: the Bench and the compare deck keep
   * a Transport that is not pressable until every buffer is there.
   */
  pressBeforeBytes?: boolean;
  /** Test seam: builds the AudioContext (passed to `createAudioEngine`). Keep it stable. */
  contextFactory?: () => AudioContext;
}

/** What `useTransport` returns. (Named apart from the `Transport` component.) */
export interface TransportController {
  status: TransportStatus;
  /** Seconds, for the readout. Changes at most once a second while playing. */
  positionS: number;
  durationS: number;
  error: Error | null;
  /** True after a press whose sound the browser blocked (the context was still suspended a second later); the next press clears it. */
  blocked: boolean;
  /** The band the engine is applying, read back from the engine after each change; null is the unfiltered recording. */
  band: BandEdges | null;
  /** Call from a press handler: the first call creates the AudioContext. */
  playPause: () => void;
  /** Jumps one 5 s window forward (1) or back (-1). */
  step: (direction: 1 | -1) => void;
  seek: (seconds: number) => void;
  toStart: () => void;
  toEnd: () => void;
  /**
   * Mix position in [0, 1] (`mixGainsN`): with two clips the equal-power pair, clip 0 at 0 and clip 1 at 1; with three,
   * A alone at 0, B alone at 0.5 and C alone at 1, blending neighbours only. Each gain is multiplied by the clip's
   * level factor. No effect with one clip.
   */
  setMix: (x: number) => void;
  /** (07-22) Explicit linear mix per clip, in `clips` order (the ladder's one-hot rungs); each is multiplied by the clip's level factor. */
  setMixGains: (values: number[]) => void;
}

export const STEP_SECONDS = 5;

/** How long after a press a still-suspended AudioContext counts as blocked sound. */
export const BLOCKED_AFTER_MS = 1000;

interface View {
  engine: AudioEngine;
  status: Exclude<TransportStatus, 'unsupported'>;
  positionS: number;
  error: Error | null;
  blocked: boolean;
}

function fresh(engine: AudioEngine): View {
  return { engine, status: 'idle', positionS: 0, error: null, blocked: false };
}

/** What an engine is keyed on: the ordered ids and durations to 1 ms, never the buffers. */
function engineKeyFor(clips: TransportClip[]): string {
  return clips.map((clip) => `${clip.id}@${Math.round(clip.durationS * 1000)}`).join('|');
}

function sameClips(a: TransportClip[], b: TransportClip[]): boolean {
  return a.length === b.length && a.every((clip, index) => clip.id === b[index].id && clip.buffer === b[index].buffer && clip.durationS === b[index].durationS);
}

/** Linear gain for a clip's level-matching dB (04-16); 1 when none is given or it is not a number. */
function levelFactor(levelGainsDb: number[] | undefined, index: number): number {
  const db = levelGainsDb?.[index];
  return db === undefined || !Number.isFinite(db) ? 1 : dbToLinear(db);
}

/** Each clip's final gain: its mix gain times its one level factor (07-22, RESEARCH Pattern 2). Missing mix values are silent. */
function finalGains(clips: TransportClip[], mix: number[], levelGainsDb?: number[]): Record<string, number> {
  return Object.fromEntries(clips.map((clip, index) => [clip.id, (mix[index] ?? 0) * levelFactor(levelGainsDb, index)]));
}

/** The position-driven gains for two or more clips (undefined for one: there is nothing to mix). */
function mixGains(clips: TransportClip[], x: number, levelGainsDb?: number[]): Record<string, number> | undefined {
  if (clips.length < 2) return undefined;
  return finalGains(clips, mixGainsN(clips.length, x), levelGainsDb);
}

const noopSubscribe = () => () => undefined;

export function useTransport({ clips, wells, observe, levelGainsDb, band = null, pressBeforeBytes = false, contextFactory }: UseTransportOptions): TransportController {
  const reduced = useReducedMotion(observe);
  const supported = useSyncExternalStore(noopSubscribe, isAudioSupported, () => true);

  // Keep the previous clips array while the content is the same, so an inline array does not rebuild the engine.
  const [stableClips, setStableClips] = useState(clips);
  if (!sameClips(stableClips, clips)) setStableClips(clips);

  const engineKey = engineKeyFor(stableClips);
  // The key is the dependency on purpose: a new buffer for the same ids and durations keeps the engine.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const engine = useMemo(() => createAudioEngine(contextFactory ? { contextFactory } : {}), [engineKey, contextFactory]);
  const [view, setView] = useState<View>(() => fresh(engine));
  const current = view.engine === engine ? view : fresh(engine);

  const patch = useCallback(
    (next: Partial<Omit<View, 'engine'>>) => {
      setView((previous) => ({ ...(previous.engine === engine ? previous : fresh(engine)), ...next, engine }));
    },
    [engine],
  );

  const [inView, setInView] = useState(true);

  const wellsRef = useRef(wells);
  useEffect(() => {
    wellsRef.current = wells;
  });
  const levelsRef = useRef(levelGainsDb);
  useEffect(() => {
    levelsRef.current = levelGainsDb;
  });
  const clipsRef = useRef(stableClips);
  useEffect(() => {
    clipsRef.current = stableClips;
  });
  const gainsRef = useRef<Record<string, number> | undefined>(undefined);
  const lastReadout = useRef(-1);
  /** True between a press that arrived before the bytes and the moment the queued play starts. */
  const queuedRef = useRef(false);
  /** The one-second check after a press that finds a suspended (blocked) AudioContext. */
  const blockTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const token = useId();
  /** The buffers already handed to the current engine, by id. */
  const loadedRef = useRef(new Map<string, ArrayBuffer>());

  const durationS = stableClips[0]?.durationS ?? 0;

  /** Writes the position to every well (no React render) and, when due, to the readout state. */
  const apply = useCallback(
    (seconds: number, force: boolean) => {
      for (const well of wellsRef.current) well.current?.setPlayhead(seconds);
      const whole = Math.floor(seconds);
      if (force || whole !== lastReadout.current) {
        lastReadout.current = whole;
        patch({ positionS: seconds });
      }
    },
    [patch],
  );

  // One engine per set of clip ids and durations: reset the view and dispose the engine when that changes
  // or the component goes away. The bytes are loaded separately below, so they can arrive later.
  useEffect(() => {
    if (!supported) return;
    loadedRef.current = new Map();
    queuedRef.current = false;
    gainsRef.current = mixGains(clipsRef.current, 0, levelsRef.current);
    lastReadout.current = -1;
    for (const well of wellsRef.current) well.current?.setPlayhead(0);
    const unsubscribe = engine.onEnded(() => {
      nowPlaying.release(token);
      clearTimeout(blockTimerRef.current);
      patch({ status: 'ended' });
      apply(engine.position(), true);
    });
    return () => {
      queuedRef.current = false;
      clearTimeout(blockTimerRef.current);
      nowPlaying.release(token);
      unsubscribe();
      engine.dispose();
    };
  }, [engine, supported, token, patch, apply]);

  /**
   * Holds this player paused where it is: cancels a queued play and the blocked-sound check, pauses the
   * engine, goes idle and writes the held position to the wells. Used for a press on pause, and when another
   * player claims the output.
   */
  const holdPaused = useCallback(() => {
    queuedRef.current = false;
    clearTimeout(blockTimerRef.current);
    engine.pause();
    patch({ status: 'idle' });
    apply(engine.position(), true);
  }, [engine, patch, apply]);

  const allLoaded = stableClips.every((clip) => clip.buffer !== null);
  const ids = useMemo(() => stableClips.map((clip) => clip.id), [stableClips]);

  /** Starts the engine and reports the outcome; used for a press with every buffer present and for a queued play. */
  const startEngine = useCallback(() => {
    // engine.play creates and resumes the AudioContext synchronously (a no-op when a press already primed it).
    engine.play({ ids, gains: gainsRef.current }).then(
      (started) => {
        if (started) patch({ status: 'playing' });
      },
      (error: unknown) => {
        nowPlaying.release(token);
        patch({ status: 'error', error: error instanceof Error ? error : new Error('The recording could not be played.') });
      },
    );
  }, [engine, ids, token, patch]);

  // Load each buffer into the engine as it arrives; a play queued by an early press runs once the last one is in.
  useEffect(() => {
    if (!supported) return;
    for (const clip of stableClips) {
      if (clip.buffer && loadedRef.current.get(clip.id) !== clip.buffer) {
        engine.load(clip.id, clip.buffer);
        loadedRef.current.set(clip.id, clip.buffer);
      }
    }
    if (queuedRef.current && stableClips.every((clip) => clip.buffer !== null)) {
      queuedRef.current = false;
      startEngine();
    }
  }, [engine, supported, stableClips, startEngine]);

  // The band follows the option: applied to the engine, and read back from it, so what is reported is what is playing.
  const bandLowHz = band?.lowHz;
  const bandHighHz = band?.highHz;
  useEffect(() => {
    engine.setBand(bandLowHz === undefined || bandHighHz === undefined ? null : { lowHz: bandLowHz, highHz: bandHighHz });
  }, [engine, supported, stableClips, bandLowHz, bandHighHz]);
  const subscribeBand = useCallback((notify: () => void) => engine.onBandChange(notify), [engine]);
  const appliedBand = useSyncExternalStore(subscribeBand, engine.band, () => null);

  // Off-screen pauses the clock, never the audio.
  useEffect(() => {
    const element = observe?.current;
    if (!element || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver((entries) => {
      const last = entries[entries.length - 1];
      if (last) setInView(last.isIntersecting);
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, [observe]);

  // The clock: alive only while playing and on screen. It restarts when the reduced-motion switch flips.
  const playing = current.status === 'playing';
  useEffect(() => {
    if (!playing || !inView) return;
    const clock = createPlayheadClock({
      reduced,
      getPosition: () => engine.position(),
      onTick: (seconds) => apply(seconds, false),
    });
    clock.start();
    clock.tickNow();
    return () => clock.stop();
  }, [playing, inView, reduced, engine, apply]);

  /** Play is pressable once every buffer is here, or at once with pressBeforeBytes (given every clip has a length). */
  const pressable = allLoaded || (pressBeforeBytes && stableClips.every((clip) => clip.durationS > 0));

  const playPause = useCallback(() => {
    if (!supported) return;
    if (current.status === 'playing' || current.status === 'loading') {
      // A press while loading cancels the queued play; engine.pause cancels a decode in flight.
      holdPaused();
      nowPlaying.release(token);
      return;
    }
    if (!pressable) return;
    // This player is about to sound: any other player on the page is paused first.
    nowPlaying.claim(token, holdPaused);
    patch({ status: 'loading', error: null, blocked: false });
    clearTimeout(blockTimerRef.current);
    if (!allLoaded) {
      // The bytes are not here yet: satisfy the autoplay rule now, inside the press, and play when they arrive.
      try {
        engine.prime();
        queuedRef.current = true;
      } catch (error) {
        nowPlaying.release(token);
        patch({ status: 'error', error: error instanceof Error ? error : new Error('The recording could not be played.') });
        return;
      }
    } else {
      startEngine();
    }
    // A browser that keeps the context suspended after a press has blocked the sound: say so, never retry alone.
    blockTimerRef.current = setTimeout(() => {
      if (engine.contextState() !== 'suspended') return;
      holdPaused();
      nowPlaying.release(token);
      patch({ blocked: true });
    }, BLOCKED_AFTER_MS);
  }, [supported, current.status, pressable, allLoaded, engine, token, patch, holdPaused, startEngine]);

  const seek = useCallback(
    (seconds: number) => {
      const target = Math.min(Math.max(Number.isFinite(seconds) ? seconds : 0, 0), durationS);
      const wasPlaying = engine.isPlaying();
      engine.seek(target);
      if (!wasPlaying) patch({ status: target >= durationS && durationS > 0 ? 'ended' : current.status === 'ended' ? 'idle' : current.status });
      apply(engine.position(), true);
    },
    [engine, durationS, patch, apply, current.status],
  );

  const step = useCallback((direction: 1 | -1) => seek(engine.position() + direction * STEP_SECONDS), [seek, engine]);
  const toStart = useCallback(() => seek(0), [seek]);
  const toEnd = useCallback(() => seek(durationS), [seek, durationS]);

  const setMix = useCallback(
    (x: number) => {
      const gains = mixGains(stableClips, x, levelsRef.current);
      if (!gains) return;
      gainsRef.current = gains;
      engine.setGains(gains);
    },
    [engine, stableClips],
  );

  const setMixGains = useCallback(
    (values: number[]) => {
      // Each value is a linear mix in [0, 1]; anything else (negative, above one, not a number) is clamped, so a
      // mix can only keep a clip at its original level or quieten it.
      const clamped = stableClips.map((_, index) => {
        const value = values[index];
        return value === undefined || !Number.isFinite(value) ? 0 : Math.min(1, Math.max(0, value));
      });
      const gains = finalGains(stableClips, clamped, levelsRef.current);
      gainsRef.current = gains;
      engine.setGains(gains);
    },
    [engine, stableClips],
  );

  return {
    status: !supported ? 'unsupported' : current.status === 'idle' && !pressable ? 'loading' : current.status,
    positionS: current.positionS,
    durationS,
    error: current.error,
    blocked: current.blocked,
    band: appliedBand,
    playPause,
    step,
    seek,
    toStart,
    toEnd,
    setMix,
    setMixGains,
  };
}
