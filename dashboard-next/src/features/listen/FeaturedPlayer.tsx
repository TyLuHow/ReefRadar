'use client';

import { useMemo, useRef, useState } from 'react';
import { useReferenceSites } from '@/features/contract';
import {
  BAND_TABLE,
  BandControls,
  BandSection,
  NO_WEB_AUDIO_NOTE,
  NativeAudioFallback,
  ReferenceLabelCluster,
  SPECTROGRAM_SPEC,
  SourceLine,
  Spectrogram,
  Transport,
  bandEdgesForSelection,
  formatDb,
  regionIdForSite,
  useClipSpectrogram,
  useTransport,
  type SpectrogramCaption,
  type BandId,
  type SpectrogramHandle,
  type TransportClip,
} from '@/features/instrument';
import { EmptyState, ErrorState } from '@/features/ui';
import { type AudioExcerpt, excerptCitationId, getExcerpt } from '@/lib/audio-manifest';
import { getCitation } from '@/lib/citations';
import { LISTEN_EYEBROW, LISTEN_HEADLINE, NO_RECORDING, playbackStopped } from './copy';
import { RecordingChooser } from './RecordingChooser';
import { FEATURED_EXCERPT_ID, useListenUrl } from './url-state';

// The featured default lives with the URL state (its default `clip`); re-exported so existing imports keep working.
export { FEATURED_EXCERPT_ID };

const ALL_BAND_IDS = BAND_TABLE.map((band) => band.id);
/** The table as the spectrogram's hairlines (50, 800, 2000 and 7000 Hz, labelled Low and High). */
const BAND_HAIRLINES = [...BAND_TABLE];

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
export interface FeaturedPlayerProps {
  /** The clip to show; null shows the empty state. Default: the featured constant. */
  excerptId?: string | null;
  /** The band selection: one band, or null for both. Controlled together with `onBandsChange`; without it the player keeps its own. */
  bands?: BandId | null;
  onBandsChange?: (band: BandId | null) => void;
  /** A polite notice under the heading (an id dropped from the address), rendered as text. */
  notice?: string | null;
  /** Called with the excerpt id a person picks in the list; giving it adds the Choose a recording list to the facts block. */
  onChooseClip?: (excerptId: string) => void;
  /** The contract's place label for a site, for the list's options. */
  placeOf?: (siteId: string) => string | undefined;
}

export function FeaturedPlayer({ excerptId = FEATURED_EXCERPT_ID, bands, onBandsChange, notice = null, onChooseClip, placeOf }: FeaturedPlayerProps = {}) {
  const [localBands, setLocalBands] = useState<BandId | null>(null);
  const band = onBandsChange === undefined ? localBands : (bands ?? null);
  const change = onBandsChange ?? setLocalBands;
  // The polite announcement made when choosing a clip stops one that was playing (empty otherwise).
  const [stopped, setStopped] = useState('');

  // With no clip selected the section says so and renders no player and no source line (07-08).
  if (excerptId === null) return <FeaturedEmpty notice={notice} />;
  return (
    <>
      <FeaturedClip
        excerptId={excerptId}
        band={band}
        onBandChange={change}
        notice={notice}
        onChooseClip={onChooseClip}
        placeOf={placeOf}
        onStopped={setStopped}
      />
      <p role="status" data-live-region="clip-changed" className="sr-only">
        {stopped}
      </p>
    </>
  );
}

/**
 * The featured player wired to the address (07-23): the clip and the band selection come from `clip` and
 * `bands`, the dropped-id notice from the one-time cleanup. The page renders this one.
 */
export function ListenFeatured() {
  const url = useListenUrl();
  const sites = useReferenceSites();
  // The place of each site, from the contract once it has loaded; until then the list names the country.
  const places = useMemo(() => new Map((sites.data ?? []).map((site) => [site.site_id, site.location_label])), [sites.data]);
  const placeOf = useMemo(() => (siteId: string) => places.get(siteId), [places]);
  return (
    <FeaturedPlayer
      excerptId={url.clip}
      bands={url.bands}
      onBandsChange={url.setBands}
      notice={url.notice}
      onChooseClip={url.setClip}
      placeOf={placeOf}
    />
  );
}

/** The notice for an id the address named that has no recording: a polite status, plain text. */
function Notice({ text }: { text: string | null }) {
  if (text === null) return null;
  return (
    <div className="mt-6 px-(--gutter)">
      <p role="status" data-testid="listen-notice" className="bg-ground p-3 text-ink">
        {text}
      </p>
    </div>
  );
}

function FeaturedEmpty({ notice }: { notice: string | null }) {
  return (
    <section aria-label="Featured recording" id="featured" data-testid="featured-player" data-playing-band="all">
      <BandSection as="div" insetHeading eyebrow={LISTEN_EYEBROW} headline={LISTEN_HEADLINE} headingLevel={1} className="pt-8 pb-8">
        <Notice text={notice} />
        <div className="mt-6 px-(--gutter)">
          <div className="bg-ground p-3 text-ink">
            <EmptyState title={NO_RECORDING.title} body={NO_RECORDING.body} />
          </div>
        </div>
      </BandSection>
    </section>
  );
}

function FeaturedClip({
  excerptId,
  band,
  onBandChange,
  notice,
  onChooseClip,
  placeOf,
  onStopped,
}: {
  excerptId: string;
  band: BandId | null;
  onBandChange: (band: BandId | null) => void;
  notice: string | null;
  onChooseClip: ((excerptId: string) => void) | undefined;
  placeOf: ((siteId: string) => string | undefined) | undefined;
  onStopped: (text: string) => void;
}) {
  const excerpt = useMemo(() => getExcerpt(excerptId), [excerptId]);
  const clip = useClipSpectrogram(excerpt.url_path);
  const wellRef = useRef<SpectrogramHandle>(null);
  const observeRef = useRef<HTMLDivElement>(null);
  // Absent in the address means both bands (the whole recording).
  const selected = useMemo<ReadonlySet<BandId>>(() => new Set(band === null ? ALL_BAND_IDS : [band]), [band]);
  const regionIds = useMemo(() => [regionIdForSite(excerpt.site_id)], [excerpt.site_id]);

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
  // Without Web Audio (07-10, LISTEN-09): a native player for the committed clip; no bands, no overlay, no scrub.
  const noWebAudio = transport.status === 'unsupported';
  const wells = useMemo(() => [wellRef], []);

  return (
    <section aria-label="Featured recording" id="featured" data-testid="featured-player" data-playing-band={playingBand}>
      <BandSection
        as="div"
        insetHeading
        eyebrow={LISTEN_EYEBROW}
        headline={LISTEN_HEADLINE}
        headingLevel={1}
        className="pt-8 pb-8"
      >
        <Notice text={notice} />
        <div ref={observeRef} className="mt-6 flex flex-col gap-6">
          <div className="px-(--gutter)">
            {noWebAudio ? (
              <NativeAudioFallback urlPath={excerpt.url_path} label="Play" wells={wells} />
            ) : (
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
            )}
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
            bands={noWebAudio ? undefined : BAND_HAIRLINES}
            playingBand={noWebAudio ? null : bandEdgesForSelection(selected)}
            onScrub={noWebAudio ? undefined : transport.seek}
          />
          <div className="flex flex-col gap-3 px-(--gutter)">
            {noWebAudio ? (
              <p data-testid="listen-no-web-audio" className="bg-ground p-3 text-ink">
                {NO_WEB_AUDIO_NOTE}
              </p>
            ) : (
              <BandControls
                tone="well"
                selected={selected}
                nyquistHz={excerpt.sample_rate_hz / 2}
                regionIds={regionIds}
                onChange={(next) => {
                  // One band alone is kept in the address; both bands (or, never, none) is the whole recording.
                  onBandChange(next.size === 1 ? [...next][0]! : null);
                }}
              />
            )}
          </div>
        </div>
      </BandSection>
      {/* The facts block on the ground: the clip's source on the left; the right column holds the Choose a recording list (07-23). */}
      <div data-testid="featured-facts" className="grid gap-6 px-(--gutter) py-6 lg:grid-cols-2">
        <div className="flex flex-col gap-4">
          <SourceLine excerpt={excerpt} tone="ground" withChip />
          <ReferenceLabelCluster excerpt={excerpt} />
        </div>
        {onChooseClip === undefined ? null : (
          <RecordingChooser
            selectedId={excerptId}
            placeOf={placeOf}
            onChoose={(id) => {
              // The new clip disposes the engine, so playback stops; say so only when something was playing.
              onStopped(transport.status === 'playing' ? playbackStopped(id) : '');
              onChooseClip(id);
            }}
          />
        )}
      </div>
    </section>
  );
}
