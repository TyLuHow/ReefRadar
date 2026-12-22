'use client';

import { useCallback, useEffect, useId, useRef, type RefObject } from 'react';
import clsx from 'clsx';
import { nowPlaying } from './now-playing';
import type { SpectrogramHandle } from './Spectrogram';
import { isClipPath } from './useClipSpectrogram';

/**
 * Playback for a browser with no Web Audio (07-22, LISTEN-09): the site's committed clip through a plain
 * `<audio controls preload="none">`, with the spectrogram playhead following the element's `currentTime`.
 *
 * What it does and does not do (UI-SPEC "Playback rules, autoplay and fallback", "No Web Audio"):
 *  - It never calls `play()`. Only the person's press on the native controls starts sound.
 *  - It renders nothing for a path that `isClipPath` rejects, so the `src` is always a committed /audio/ clip
 *    (T-07-52).
 *  - It takes part in the one-player-at-a-time rule: starting claims the page-wide now-playing owner, and
 *    when another player claims it this element pauses itself (its position stays).
 *  - While playing, a 250 ms interval writes `currentTime` to every well's `setPlayhead` (no React render);
 *    paused, the interval stops. Seeking with the native controls moves the playhead at once.
 *  - Bands and level matching do not exist here: the recording plays unfiltered at its original level.
 */

/** The one line that tells the person what is different without Web Audio (UI-SPEC Copywriting, "No Web Audio"). */
export const NO_WEB_AUDIO_NOTE = 'This browser has no Web Audio, so bands and level matching are off. The recording plays unfiltered, at its original level.';

/** The playhead follows the element four times a second. */
export const NATIVE_PLAYHEAD_INTERVAL_MS = 250;

export interface NativeAudioFallbackProps {
  /** The committed clip's /audio/ path (a manifest `url_path`). */
  urlPath: string;
  /** The element's accessible name, e.g. "Play ind_H1". */
  label: string;
  /** Wells whose playhead follows `currentTime`. */
  wells?: RefObject<SpectrogramHandle | null>[];
  className?: string;
}

export function NativeAudioFallback({ urlPath, label, wells, className }: NativeAudioFallbackProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const token = useId();
  const wellsRef = useRef(wells);
  useEffect(() => {
    wellsRef.current = wells;
  });
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const writePlayhead = useCallback(() => {
    const element = audioRef.current;
    if (!element) return;
    for (const well of wellsRef.current ?? []) well.current?.setPlayhead(element.currentTime);
  }, []);

  const stopTimer = useCallback(() => {
    clearInterval(timerRef.current);
    timerRef.current = undefined;
  }, []);

  const handlePlay = useCallback(() => {
    // Starting claims the shared output; the previous owner is paused. Pausing us is a plain pause().
    nowPlaying.claim(token, () => audioRef.current?.pause());
    stopTimer();
    writePlayhead();
    timerRef.current = setInterval(writePlayhead, NATIVE_PLAYHEAD_INTERVAL_MS);
  }, [token, stopTimer, writePlayhead]);

  const handleStop = useCallback(() => {
    stopTimer();
    nowPlaying.release(token);
    writePlayhead();
  }, [token, stopTimer, writePlayhead]);

  useEffect(
    () => () => {
      clearInterval(timerRef.current);
      nowPlaying.release(token);
    },
    [token],
  );

  if (!isClipPath(urlPath)) return null;

  return (
    <audio
      ref={audioRef}
      controls
      preload="none"
      src={urlPath}
      aria-label={label}
      data-native-audio=""
      className={clsx('w-full', className)}
      onPlay={handlePlay}
      onPause={handleStop}
      onEnded={handleStop}
      onSeeked={writePlayhead}
    />
  );
}
