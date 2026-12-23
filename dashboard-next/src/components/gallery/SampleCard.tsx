'use client';

import { useState, useRef, useCallback, useEffect, useId } from 'react';
import Link from 'next/link';
import { Play, Pause } from 'lucide-react';
import { ClipPicture } from '@/features/reef-day';
import { StatusMark } from '@/features/ui';
import { getExcerpt, attributionLine } from '@/lib/audio-manifest';
import { formatStatus } from '@/lib/utils';
import type { Sample } from '@/types';

/**
 * The dataset's own label_original for a sample, looked up in the audio
 * manifest by the sample's id (which is the manifest excerpt_id for every
 * manifest-derived sample). Falls back to a formatted status when the
 * manifest has no matching excerpt (01-18, D-17/TRUTH-07/09): this is a
 * reference label assigned by MARRS, never a model output.
 */
function referenceLabelFor(sample: Sample): string {
  try {
    return getExcerpt(sample.id).label?.label_original ?? formatStatus(sample.category);
  } catch {
    return formatStatus(sample.category);
  }
}


interface SampleCardProps {
  sample: Sample;
  /** Currently playing sample ID from parent (only one plays at a time) */
  playingId: string | null;
  onPlay: (id: string) => void;
  onPause: () => void;
}

export function SampleCard({ sample, playingId, onPlay, onPause }: SampleCardProps) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [playError, setPlayError] = useState(false);
  const isPlaying = playingId === sample.id;
  const idPrefix = useId();
  const referenceLabel = referenceLabelFor(sample);

  const togglePlay = useCallback(() => {
    if (!audioRef.current) {
      const audio = new Audio(sample.audio_url);
      audio.crossOrigin = 'anonymous';
      audioRef.current = audio;
      audio.addEventListener('timeupdate', () => {
        if (audio.duration) setProgress(audio.currentTime / audio.duration);
      });
      audio.addEventListener('ended', () => {
        setProgress(0);
        onPause();
      });
    }

    if (isPlaying) {
      audioRef.current.pause();
      onPause();
    } else {
      // play() returns a promise that rejects for an expired presigned URL,
      // CORS failure or autoplay policy: only report "playing" once it resolves.
      setPlayError(false);
      audioRef.current
        .play()
        .then(() => onPlay(sample.id))
        .catch(() => {
          audioRef.current?.pause();
          setPlayError(true);
          onPause();
        });
    }
  }, [isPlaying, sample.audio_url, sample.id, onPlay, onPause]);

  /** Pressing the picture jumps there once the clip has been started; before that it starts it. */
  const seek = useCallback(
    (fraction: number) => {
      const audio = audioRef.current;
      if (audio && Number.isFinite(audio.duration)) {
        audio.currentTime = fraction * audio.duration;
        setProgress(fraction);
      }
      if (!isPlaying) togglePlay();
    },
    [isPlaying, togglePlay],
  );

  // Pause when another card starts playing (an effect, not a side effect in render)
  useEffect(() => {
    if (!isPlaying && audioRef.current && !audioRef.current.paused) {
      audioRef.current.pause();
    }
  }, [isPlaying]);

  // Stop and release the element if the card unmounts mid-playback
  useEffect(() => {
    return () => {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current = null;
      }
    };
  }, []);

  return (
    <article className="flex h-full flex-col">
      <ClipPicture clipId={sample.id} progress={progress} onSeek={seek} />
      <div className="mt-3 flex items-start gap-3">
        <button
          type="button"
          onClick={togglePlay}
          className="flex size-12 shrink-0 items-center justify-center bg-control text-on-control hover:bg-control-hover"
          aria-label={isPlaying ? 'Pause' : 'Play'}
          aria-describedby={`${idPrefix}-title`}
        >
          {isPlaying ? <Pause className="size-5" /> : <Play className="ml-0.5 size-5" />}
        </button>
        <div>
          <h3 id={`${idPrefix}-title`} className="text-body leading-snug font-semibold">
            {sample.name}
          </h3>
          <p className="text-small text-muted">
            {sample.country}, {sample.duration_seconds} s
          </p>
        </div>
      </div>
      <p className="mt-3 flex items-start gap-2 text-small" title="A reference label assigned by the dataset, not a model output">
        <StatusMark status={sample.category} size={16} className="mt-0.5 shrink-0" />
        <span>Reference label: {referenceLabel} &middot; assigned by MARRS</span>
      </p>
      <p className="mt-2 text-small text-muted">{sample.description}</p>
      <p className="mt-2 text-small wrap-anywhere text-muted">{attributionLine()}</p>
      {playError && (
        <p className="mt-2 text-small" role="alert">
          This recording could not be played (the link may have expired). Reload the page to try again.
        </p>
      )}
      <Link
        href={`/experience?sample=${sample.id}`}
        className="mt-auto inline-flex min-h-11 items-center self-start pt-2 text-body text-accent underline underline-offset-4 hover:decoration-2"
      >
        Analyze This
      </Link>
    </article>
  );
}
