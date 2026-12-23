'use client';

import { useEffect, useRef, useState } from 'react';
import { loadLevelImage } from './level-image';

export interface ClipPictureProps {
  /** The gallery clip's id: its picture is /reef-day/clips/{id}.png, built by scripts/build_reef_day.py. */
  clipId: string;
  /** How far through the clip playback is, 0 to 1; 0 hides the playhead. */
  progress: number;
  /** Pressing the picture jumps there. */
  onSeek?: (fraction: number) => void;
}

/** A whole clip as a small picture on the instrument's one colour scale, with a playhead. Loaded when it nears the screen. */
export function ClipPicture({ clipId, progress, onSeek }: ClipPictureProps) {
  const frame = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [state, setState] = useState<'waiting' | 'ready' | 'missing'>('waiting');

  useEffect(() => {
    const el = frame.current;
    if (!el || !/^[A-Za-z0-9_]+$/.test(clipId)) return;
    let cancelled = false;
    const load = () =>
      loadLevelImage(`/reef-day/clips/${clipId}.png`).then(
        (source) => {
          const target = canvas.current;
          if (cancelled || !target) return;
          target.width = source.width;
          target.height = source.height;
          target.getContext('2d')?.drawImage(source, 0, 0);
          setState('ready');
        },
        () => {
          if (!cancelled) setState('missing');
        },
      );
    if (typeof IntersectionObserver === 'undefined') {
      void load();
      return () => {
        cancelled = true;
      };
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void load();
      },
      { rootMargin: '400px' },
    );
    observer.observe(el);
    return () => {
      cancelled = true;
      observer.disconnect();
    };
  }, [clipId]);

  return (
    <div
      ref={frame}
      data-testid="clip-picture"
      data-state={state}
      className={`relative h-36 w-full overflow-hidden bg-[#0b0d12]${onSeek ? ' cursor-pointer' : ''}`}
      onClick={(event) => {
        const rect = event.currentTarget.getBoundingClientRect();
        onSeek?.(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)));
      }}
    >
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      {progress > 0 ? <span aria-hidden="true" className="absolute inset-y-0 w-0.5 bg-white outline-1 outline-[#0b0d12]" style={{ left: `${progress * 100}%` }} /> : null}
      {state === 'missing' ? <p className="absolute bottom-2 left-3 text-sm text-[#e7e9ee]">Picture not available for this clip.</p> : null}
    </div>
  );
}
