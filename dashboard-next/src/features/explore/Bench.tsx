'use client';

import clsx from 'clsx';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useQueryStates } from 'nuqs';
import { memo, useEffect, useId, useMemo, useRef } from 'react';
import { useContract, type ContractSite } from '@/features/contract';
import {
  ProvenanceChip,
  SPECTROGRAM_SPEC,
  Spectrogram,
  Transport,
  formatDb,
  useClipSpectrogram,
  useTransport,
  whyPanelDataFromSite,
  type SpectrogramCaption,
  type SpectrogramHandle,
  type TransportClip,
} from '@/features/instrument';
import { NO_WEB_AUDIO_NOTE, NativeAudioFallback } from '@/features/instrument/NativeAudioFallback';
import { Button, EmptyState, STATUS_LABELS, StatusMark } from '@/features/ui';
import { type AudioExcerpt, excerptCaption, excerptCitationId } from '@/lib/audio-manifest';
import { CompareChips } from './CompareChips';
import { excerptForSite } from './recordings';
import { useExploreStore } from './store';
import { exploreParsers, useExploreActions, useSelection } from './url-state';
import { useMediaQuery } from './use-media-query';
import { BENCH_CLUSTER, BENCH_EMPTY, benchAttribution, benchNoClip, playbackStopped } from './workspace-copy';

/**
 * The Bench (06-12, UI-SPEC "Bench (Claude's discretion, before Phase 7)"): the selected site's real,
 * attributed clip with the Phase 4 Spectrogram (panel variant, fixed -120 to -50 dB scale), a compact
 * Transport, the excerpt caption and the attribution line. Nothing here is synthetic: the Bench loads
 * only the committed excerpt of the site it names (`excerptForSite`), never another site's, and nothing
 * plays until the person presses play. Phase 7 replaces the internals; the slot, the header and the URL
 * key stay.
 *
 * `BenchBody` is the part below the header and is exported so the Inspector can show the same content
 * below 1024 px (06-13). `Bench` is the desktop strip under the Atlas: a 48 px header (the id, its mark
 * and status word, the source chip and a collapse button) over the body. It is open when the `bench` key
 * says so, and otherwise when the selected site has a recording; collapsing keeps the header only.
 */

const STRIP_QUERY = '(min-width: 1024px)';
const SHORT_QUERY = '(max-height: 799px)';

/** The well's metadata-only description: duration, rate and the manifest RMS level, never anything about content. */
function describeExcerpt(excerpt: AudioExcerpt): string {
  const rate = Number((excerpt.sample_rate_hz / 1000).toFixed(3));
  const level = excerpt.rms_dbfs === undefined ? '' : `, RMS level ${formatDb(excerpt.rms_dbfs)} dBFS (from the audio manifest)`;
  return `${excerpt.duration_s} s excerpt at ${rate} kHz${level}.`;
}

/** What a Bench body tells its owner about playback. */
export interface PlaybackReporter {
  /** The body for `siteId` is playing (or not). Ignored while the owner's record names another site. */
  report: (siteId: string, playing: boolean) => void;
  /** Playback ended by the person's own act (collapsing the strip): there is nothing to announce. */
  reset: () => void;
}

/**
 * The stop-on-change announcement (UI-SPEC "Bench": "Playback stopped. Clip changed to {id}."). The owner of
 * a Bench calls this with the selected site id and hands the returned reporter to `BenchBody`.
 *
 * Changing the clip disposes the transport's engine, so playback stops and the status reads idle in the same
 * commit as the new selection. The body therefore reports "playing" only while the record names its own site,
 * and never on the commit that changes the site; this effect (which runs after the body's) then finds the
 * record of the previous commit still saying "playing" and announces. It also covers a selection that
 * collapses the strip (a site without a recording), where the body is gone and cannot tell. A selection that
 * is cleared, or a cluster, has no clip id to name and announces nothing.
 */
export function usePlaybackStopAnnouncer(siteId: string | null): PlaybackReporter {
  const announce = useExploreStore((state) => state.announce);
  const record = useRef<{ id: string | null; playing: boolean }>({ id: null, playing: false });
  useEffect(() => {
    const previous = record.current;
    if (previous.id === siteId) return;
    if (previous.playing && previous.id !== null && siteId !== null) announce(playbackStopped(siteId));
    record.current = { id: siteId, playing: false };
  });
  return useMemo<PlaybackReporter>(
    () => ({
      report: (id, playing) => {
        const current = record.current;
        // A body that finds no record yet claims it; a record that names another site is left alone.
        if (current.id === null) current.id = id;
        if (current.id === id) current.playing = playing;
      },
      reset: () => {
        record.current.playing = false;
      },
    }),
    [],
  );
}

export interface BenchBodyProps {
  site: ContractSite;
  /** From `usePlaybackStopAnnouncer`; without it the body plays and stops as usual but announces nothing. */
  playback?: PlaybackReporter;
}

/** The selected site's clip, or the plain statement that it has none. */
export const BenchBody = memo(function BenchBody({ site, playback }: BenchBodyProps) {
  const excerpt = excerptForSite(site.site_id);
  const excerptId = excerpt?.excerpt_id;
  const clip = useClipSpectrogram(excerpt?.url_path ?? null);
  const wellRef = useRef<SpectrogramHandle>(null);
  const wells = useMemo(() => [wellRef], []);
  const observeRef = useRef<HTMLDivElement>(null);

  // The clip identity changes with the selection, which disposes the transport's engine (playback stops, the playhead resets).
  const { buffer, samples, sampleRate } = clip;
  const transportClips = useMemo<TransportClip[]>(
    () => (excerptId !== undefined && buffer && samples && sampleRate ? [{ id: excerptId, buffer, durationS: samples.length / sampleRate }] : []),
    [excerptId, buffer, samples, sampleRate],
  );
  const transport = useTransport({ clips: transportClips, wells, observe: observeRef });

  // The compare dialog has its own transport: pause this one while it is open, so two recordings never sound at once.
  // The playhead stays where it was, and nothing resumes by itself.
  const compareOpen = useExploreStore((state) => state.compareOpen);
  const { status: transportStatus, playPause } = transport;
  useEffect(() => {
    if (compareOpen && (transportStatus === 'playing' || transportStatus === 'loading')) playPause();
  }, [compareOpen, transportStatus, playPause]);

  // Tell the announcer whether this site's clip is playing (see usePlaybackStopAnnouncer for why it runs every commit).
  useEffect(() => {
    playback?.report(site.site_id, transport.status === 'playing');
  });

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

  if (excerpt === undefined) {
    const copy = benchNoClip(site.site_id);
    return (
      <div data-testid="bench-body" data-bench-state="no-clip" className="p-4">
        <EmptyState variant="inline" title={copy.title} body={copy.body} />
      </div>
    );
  }

  const failed = clip.status === 'error';
  const waiting = clip.status !== 'ready';
  const status = failed ? 'error' : waiting ? 'loading' : transport.status;
  const noWebAudio = transport.status === 'unsupported';

  return (
    <div ref={observeRef} data-testid="bench-body" className="@container">
      {/* Transport on the left, the well filling the rest; where the strip is too narrow for a readable time axis
          (the 1280 px layout gives it about 630 px), the Transport sits above the well instead. */}
      <div className="flex flex-col gap-3 p-4 @min-[700px]:flex-row @min-[700px]:gap-4">
        <div className="shrink-0 @min-[700px]:w-44">
          {noWebAudio ? (
            // No Web Audio (07-22): the clip plays through a plain audio element and the playhead follows it.
            <NativeAudioFallback urlPath={excerpt.url_path} label={`Play ${excerpt.site_id}`} wells={wells} />
          ) : (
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
          )}
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <Spectrogram
            ref={wellRef}
            variant="panel"
            source={clip.matrix}
            description={describeExcerpt(excerpt)}
            caption={caption}
            state={failed ? 'error' : waiting ? 'loading' : undefined}
            onScrub={noWebAudio ? undefined : transport.seek}
          />
          {noWebAudio ? (
            <p data-testid="bench-no-web-audio" className="text-small text-muted">
              {NO_WEB_AUDIO_NOTE}
            </p>
          ) : null}
          <p className="text-small text-muted">{excerptCaption(excerpt)}</p>
          <p data-testid="bench-attribution" className="text-small text-muted">
            {benchAttribution(excerptCitationId())}
          </p>
        </div>
      </div>
    </div>
  );
});

export interface BenchProps {
  /** Every contract site, to look the selected one up. */
  sites: readonly ContractSite[];
}

/** The mark, the status word and the source chip of the selected site, for the header. */
function SiteIdentity({ site }: { site: ContractSite }) {
  const contract = useContract();
  const panel = whyPanelDataFromSite(site, { datasetVersion: contract.data?.dataset_version ?? null });
  return (
    <>
      <span data-testid="bench-site-id" className="font-data text-lead">
        {site.site_id}
      </span>
      <span className="inline-flex items-center gap-2 text-body font-semibold">
        <StatusMark status={site.status} size={20} />
        <span>{STATUS_LABELS[site.status]}</span>
      </span>
      <ProvenanceChip kind="source" panel={panel} />
    </>
  );
}

/** The desktop Bench strip, from 1024 px up; below that the Inspector carries the Bench body (06-13). */
export function Bench({ sites }: BenchProps) {
  const { siteId, clusterId } = useSelection();
  const [{ bench }] = useQueryStates({ bench: exploreParsers.bench });
  const { setBench } = useExploreActions();
  const bodyId = useId();
  const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);
  const playback = usePlaybackStopAnnouncer(site?.site_id ?? null);
  const strip = useMediaQuery(STRIP_QUERY, true);
  const short = useMediaQuery(SHORT_QUERY, false);
  if (!strip) return null;

  // Open when the URL says so; with no key, open exactly when the selected site has a recording to show.
  const open = bench ?? (site !== undefined && excerptForSite(site.site_id) !== undefined);

  return (
    <section
      aria-label="Listening bench"
      className={clsx(
        'bg-ground border-rule flex shrink-0 flex-col border-t',
        open && (short ? 'h-(--size-bench-short)' : 'h-(--size-bench)'),
        // Under 800 px of height the well is 160 high instead of 220 (UI-SPEC "Bench").
        short && '[&_[data-well]]:h-[160px] [&_[data-spectrogram-state]]:h-[160px]',
      )}
    >
      {/* The header is 48 high in one row; with the compare set it wraps to a second row (the collapse button stays at the top end). */}
      <div className="flex shrink-0 items-start gap-4 px-4">
        <div className="flex min-h-(--size-bench-collapsed) min-w-0 flex-1 flex-wrap items-center gap-x-4 gap-y-1">
          <span className="type-eyebrow text-muted">LISTENING BENCH</span>
          {site === undefined ? null : <SiteIdentity site={site} />}
          <CompareChips sites={sites} />
        </div>
        <Button
          variant="icon"
          aria-label={open ? 'Collapse bench' : 'Expand bench'}
          aria-expanded={open}
          aria-controls={open ? bodyId : undefined}
          data-bench-toggle=""
          onPress={() => {
            // Collapsing is the person's own act and ends playback with the body; it is not a clip change to announce.
            playback.reset();
            setBench(!open);
          }}
          className="mt-0.5 shrink-0"
        >
          {open ? <ChevronDown aria-hidden="true" size={20} /> : <ChevronUp aria-hidden="true" size={20} />}
        </Button>
      </div>
      {open ? (
        <div id={bodyId} className="min-h-0 flex-1 overflow-y-auto">
          {site !== undefined ? (
            <BenchBody site={site} playback={playback} />
          ) : (
            <div className="p-4">
              <EmptyState variant="inline" {...(clusterId !== null ? BENCH_CLUSTER : BENCH_EMPTY)} />
            </div>
          )}
        </div>
      ) : null}
    </section>
  );
}
