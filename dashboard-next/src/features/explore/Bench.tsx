'use client';

import clsx from 'clsx';
import { useCallback, useMemo, useRef, useSyncExternalStore } from 'react';
import type { ContractSite } from '@/features/contract';
import {
  SPECTROGRAM_SPEC,
  Spectrogram,
  Transport,
  formatDb,
  useClipSpectrogram,
  useTransport,
  type SpectrogramCaption,
  type SpectrogramHandle,
  type TransportClip,
} from '@/features/instrument';
import { type AudioExcerpt, excerptCaption, excerptCitationId } from '@/lib/audio-manifest';
import { excerptForSite } from './recordings';
import { useSelection } from './url-state';
import { benchAttribution } from './workspace-copy';

/**
 * The Bench (06-12, UI-SPEC "Bench (Claude's discretion, before Phase 7)"): the selected site's real,
 * attributed clip with the Phase 4 Spectrogram (panel variant, fixed -120 to -50 dB scale), a compact
 * Transport, the excerpt caption and the attribution line. Nothing here is synthetic: the Bench loads
 * only the committed excerpt of the site it names (`excerptForSite`), never another site's, and nothing
 * plays until the person presses play. Phase 7 replaces the internals; the slot stays.
 *
 * `BenchBody` is the part below the header and is exported so the Inspector can show the same content
 * below 1024 px (06-13). `Bench` is the desktop strip under the Atlas.
 */

const STRIP_QUERY = '(min-width: 1024px)';
const SHORT_QUERY = '(max-height: 799px)';

/** A media query as a boolean; `fallback` is used on the server and where matchMedia does not exist (a test environment). */
function useMediaQuery(query: string, fallback: boolean): boolean {
  const subscribe = useCallback(
    (onChange: () => void) => {
      if (typeof window.matchMedia !== 'function') return () => undefined;
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    [query],
  );
  const getSnapshot = useCallback(
    () => (typeof window.matchMedia === 'function' ? window.matchMedia(query).matches : fallback),
    [query, fallback],
  );
  return useSyncExternalStore(subscribe, getSnapshot, () => fallback);
}

/** The well's metadata-only description: duration, rate and the manifest RMS level, never anything about content. */
function describeExcerpt(excerpt: AudioExcerpt): string {
  const rate = Number((excerpt.sample_rate_hz / 1000).toFixed(3));
  const level = excerpt.rms_dbfs === undefined ? '' : `, RMS level ${formatDb(excerpt.rms_dbfs)} dBFS (from the audio manifest)`;
  return `${excerpt.duration_s} s excerpt at ${rate} kHz${level}.`;
}

export interface BenchBodyProps {
  site: ContractSite;
}

export function BenchBody({ site }: BenchBodyProps) {
  const excerpt = excerptForSite(site.site_id);
  const excerptId = excerpt?.excerpt_id;
  const clip = useClipSpectrogram(excerpt?.url_path ?? null);
  const wellRef = useRef<SpectrogramHandle>(null);
  const observeRef = useRef<HTMLDivElement>(null);

  // The clip identity changes with the selection, which disposes the transport's engine (playback stops, the playhead resets).
  const { buffer, samples, sampleRate } = clip;
  const transportClips = useMemo<TransportClip[]>(
    () => (excerptId !== undefined && buffer && samples && sampleRate ? [{ id: excerptId, buffer, durationS: samples.length / sampleRate }] : []),
    [excerptId, buffer, samples, sampleRate],
  );
  const transport = useTransport({ clips: transportClips, wells: [wellRef], observe: observeRef });

  const caption = useMemo<SpectrogramCaption | undefined>(
    () =>
      excerpt === undefined
        ? undefined
        : {
            siteId: excerpt.site_id,
            dataset: site.dataset_name,
            recordedAt: excerpt.recorded_at_recorder_clock,
            durationS: excerpt.duration_s,
            sampleRateHz: excerpt.sample_rate_hz,
            fftSize: SPECTROGRAM_SPEC.fftSize,
          },
    [excerpt, site.dataset_name],
  );

  if (excerpt === undefined) return null;

  const failed = clip.status === 'error';
  const waiting = clip.status !== 'ready';
  const status = failed ? 'error' : waiting ? 'loading' : transport.status;

  return (
    <div ref={observeRef} data-testid="bench-body" className="flex gap-4 p-4">
      <div className="w-56 shrink-0">
        <Transport
          size="compact"
          status={status}
          position={transport.positionS}
          duration={transport.durationS || excerpt.duration_s}
          onPlayPause={transport.playPause}
          onStep={transport.step}
          onSeek={transport.seek}
          onRetry={() => window.location.reload()}
        />
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <Spectrogram
          ref={wellRef}
          variant="panel"
          source={clip.matrix}
          description={describeExcerpt(excerpt)}
          caption={caption}
          state={failed ? 'error' : waiting ? 'loading' : undefined}
          onScrub={transport.seek}
        />
        <p className="text-small text-muted">{excerptCaption(excerpt)}</p>
        <p data-testid="bench-attribution" className="text-small text-muted">
          {benchAttribution(excerptCitationId())}
        </p>
      </div>
    </div>
  );
}

export interface BenchProps {
  /** Every contract site, to look the selected one up. */
  sites: readonly ContractSite[];
}

/** The desktop Bench strip, from 1024 px up; below that the Inspector carries the Bench body (06-13). */
export function Bench({ sites }: BenchProps) {
  const { siteId } = useSelection();
  const strip = useMediaQuery(STRIP_QUERY, true);
  const short = useMediaQuery(SHORT_QUERY, false);
  const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);
  if (!strip) return null;

  return (
    <section
      aria-label="Listening bench"
      className={clsx(
        'bg-ground border-rule flex shrink-0 flex-col border-t',
        short ? 'h-(--size-bench-short)' : 'h-(--size-bench)',
        // Under 800 px of height the well is 160 high instead of 220 (UI-SPEC "Bench").
        short && '[&_[data-well]]:h-[160px] [&_[data-spectrogram-state]]:h-[160px]',
      )}
    >
      <div className="min-h-0 flex-1 overflow-y-auto">{site === undefined ? null : <BenchBody site={site} />}</div>
    </section>
  );
}
