'use client';

import { useMemo, useRef, useState } from 'react';
import {
  BAND_TABLE,
  BandSection,
  BandToggle,
  ReferenceLabelCluster,
  SPECTROGRAM_SPEC,
  SourceLine,
  Spectrogram,
  Transport,
  bandEdgesForSelection,
  formatDb,
  useClipSpectrogram,
  useTransport,
  type SpectrogramCaption,
  type SpectrogramHandle,
  type TransportClip,
} from '@/features/instrument';
import { EmptyState, ErrorState } from '@/features/ui';
import { type AudioExcerpt, excerptCitationId, getExcerpt } from '@/lib/audio-manifest';
import { getCitation } from '@/lib/citations';

/**
 * The featured default (UI-SPEC "Default clip"): the least-disturbed reference site's committed excerpt.
 * A fixed constant, not rotated, so the timing test is deterministic.
 */
export const FEATURED_EXCERPT_ID = 'ind_H1_20220830_120000';

const ALL_BAND_IDS = BAND_TABLE.map((band) => band.id);

/** The well's metadata-only description: duration, rate and the manifest RMS level, never anything about content. */
function describeExcerpt(excerpt: AudioExcerpt): string {
  const rate = Number((excerpt.sample_rate_hz / 1000).toFixed(3));
  const level = excerpt.rms_dbfs === undefined ? '' : `, RMS level ${formatDb(excerpt.rms_dbfs)} dBFS (from the audio manifest)`;
  return `${excerpt.duration_s} s excerpt at ${rate} kHz${level}.`;
}

/**
 * The featured real recording (07-01, LISTEN-03 and LISTEN-04): a large Transport and the hero Spectrogram on
 * the band ground, then the band toggle. Nothing plays until the person presses Play. The band selection
 * goes through `bandEdgesForSelection` into the transport, so the engine plays the cited band (or the
 * unfiltered recording when both are on). The section root reports what the engine says it is applying in
 * `data-playing-band`: "all" or "{lowHz}-{highHz}".
 */
export function FeaturedPlayer({ excerptId = FEATURED_EXCERPT_ID }: { excerptId?: string | null } = {}) {
  // With no clip selected the section says so and renders no player and no source line (07-08).
  if (excerptId === null) return <FeaturedEmpty />;
  return <FeaturedClip excerptId={excerptId} />;
}

function FeaturedEmpty() {
  return (
    <section aria-label="Featured recording" id="featured" data-testid="featured-player" data-playing-band="all">
      <BandSection
        as="div"
        eyebrow="A real recording · nothing synthetic"
        headline="Listen to real reef recordings."
        headingLevel={1}
        className="pt-8 pb-8"
      >
        <div className="mt-6 px-(--gutter)">
          <div className="bg-ground p-3 text-ink">
            <EmptyState title="No recording selected." body="Choose a recording to listen." />
          </div>
        </div>
      </BandSection>
    </section>
  );
}

function FeaturedClip({ excerptId }: { excerptId: string }) {
  const excerpt = useMemo(() => getExcerpt(excerptId), [excerptId]);
  const clip = useClipSpectrogram(excerpt.url_path);
  const wellRef = useRef<SpectrogramHandle>(null);
  const observeRef = useRef<HTMLDivElement>(null);
  const [selected, setSelected] = useState<ReadonlySet<string>>(() => new Set(ALL_BAND_IDS));

  // The clip is always handed over, with the manifest's length and a null buffer until the bytes arrive, so
  // Play is enabled at once: a press before the bytes primes the audio engine, shows Loading and plays the
  // moment the recording is decoded (07-04, LISTEN-01 and LISTEN-09).
  const buffer = clip.buffer ?? null;
  const clips = useMemo<TransportClip[]>(
    () => [{ id: excerpt.excerpt_id, buffer, durationS: excerpt.duration_s }],
    [excerpt.excerpt_id, excerpt.duration_s, buffer],
  );
  const transport = useTransport({ clips, wells: [wellRef], observe: observeRef, band: bandEdgesForSelection(selected), pressBeforeBytes: true });

  const caption = useMemo<SpectrogramCaption>(
    () => ({
      siteId: excerpt.site_id,
      dataset: getCitation(excerptCitationId()).short,
      recordedAt: excerpt.recorded_at_recorder_clock,
      durationS: excerpt.duration_s,
      sampleRateHz: excerpt.sample_rate_hz,
      fftSize: SPECTROGRAM_SPEC.fftSize,
    }),
    [excerpt],
  );

  const failed = clip.status === 'error';
  const waiting = clip.status !== 'ready';
  // The Transport shows the transport's own status; only a recording that failed to load overrides it.
  const status = failed ? 'error' : transport.status;
  const playingBand = transport.band === null ? 'all' : `${transport.band.lowHz}-${transport.band.highHz}`;

  return (
    <section aria-label="Featured recording" id="featured" data-testid="featured-player" data-playing-band={playingBand}>
      <BandSection
        as="div"
        eyebrow="A real recording · nothing synthetic"
        headline="Listen to real reef recordings."
        headingLevel={1}
        className="pt-8 pb-8"
      >
        <div ref={observeRef} className="mt-6 flex flex-col gap-6">
          <div className="px-(--gutter)">
            <Transport
              size="large"
              tone="band"
              status={status}
              position={transport.positionS}
              duration={transport.durationS || excerpt.duration_s}
              onPlayPause={transport.playPause}
              onStep={transport.step}
              onSeek={transport.seek}
              onRetry={() => window.location.reload()}
            />
            {transport.blocked ? (
              // The browser kept the sound from starting: said in words, in a status region; never retried by itself.
              <div className="mt-3 bg-ground p-3 text-ink">
                <ErrorState announce="status" headingLevel={2} title="Sound did not start." body="Press play again." />
              </div>
            ) : null}
          </div>
          <Spectrogram
            ref={wellRef}
            variant="hero"
            source={clip.matrix}
            description={describeExcerpt(excerpt)}
            caption={caption}
            state={failed ? 'error' : waiting ? 'loading' : undefined}
            onScrub={transport.seek}
          />
          <div className="flex flex-col gap-3 px-(--gutter)">
            <BandToggle
              tone="well"
              bands={[...BAND_TABLE]}
              nyquistHz={excerpt.sample_rate_hz / 2}
              selectedKeys={selected}
              onSelectionChange={setSelected}
            />
          </div>
        </div>
      </BandSection>
      {/* The facts block on the ground: the clip's source on the left; the right column is kept for the chooser (07-23). */}
      <div data-testid="featured-facts" className="grid gap-6 px-(--gutter) py-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <SourceLine excerpt={excerpt} tone="ground" withChip />
          <ReferenceLabelCluster excerpt={excerpt} />
        </div>
      </div>
    </section>
  );
}
