'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BAND_TABLE,
  BandControls,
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
  type BandId,
  type SpectrogramCaption,
  type SpectrogramHandle,
  type TransportClip,
} from '@/features/instrument';
import { ErrorState, LoadingState } from '@/features/ui';
import { hourLabel } from './geometry';
import { hourAsExcerpt, useReefDayManifest, type ReefDayManifest } from './manifest';
import { ReefDayPicture } from './ReefDayPicture';

const ALL_BAND_IDS = BAND_TABLE.map((band) => band.id);
const BAND_HAIRLINES = [...BAND_TABLE];

/** Default view: the healthy reef at the hour after sunset, when the dusk chorus is under way. */
const DEFAULT_ROW = 3;
const DEFAULT_HOUR = 19;

export interface ReefDayProps {
  /** Heading level of the section's headline (1 on a page where it is the main picture). */
  headingLevel?: 1 | 2;
}

export function ReefDay({ headingLevel = 2 }: ReefDayProps) {
  const manifest = useReefDayManifest();
  const Heading = `h${headingLevel}` as 'h1' | 'h2';
  return (
    <section aria-labelledby="reef-day-heading" data-testid="reef-day" data-surface-part="reef-day" className="w-full bg-band text-on-band">
      <div className="px-(--gutter) pt-10 pb-6 md:pt-14">
        <Heading id="reef-day-heading" className="type-display text-display-xl max-w-[18ch]">
          A day on the reef, hour by hour.
        </Heading>
        <p className="mt-4 max-w-[62ch] text-on-band-muted">
          Four reefs at one place in South Sulawesi, from rubble to healthy coral, each heard for one minute at the top of
          every hour on 8 September 2022. Brighter is louder. Drag along the day, or use the arrow keys, to hear any hour.
        </p>
      </div>
      {manifest.status === 'pending' ? (
        <div className="px-(--gutter) pb-10">
          <LoadingState label="Loading the day" />
        </div>
      ) : manifest.status === 'error' ? (
        <div className="px-(--gutter) pb-10">
          <div className="bg-ground p-3 text-ink">
            <ErrorState headingLevel={3} title="The day could not be loaded." body={manifest.error.message} />
          </div>
        </div>
      ) : (
        <ReefDayLoaded manifest={manifest.data} />
      )}
    </section>
  );
}

function ReefDayLoaded({ manifest }: { manifest: ReefDayManifest }) {
  const [row, setRow] = useState(DEFAULT_ROW < manifest.sites.length ? DEFAULT_ROW : 0);
  const [hour, setHour] = useState(DEFAULT_HOUR);
  const [band, setBand] = useState<BandId | null>(null);
  const site = manifest.sites[row]!;
  const entry = site.hours[hour]!;
  const excerpt = useMemo(() => hourAsExcerpt(manifest, site, entry), [manifest, site, entry]);
  const clip = useClipSpectrogram(excerpt.url_path);
  const wellRef = useRef<SpectrogramHandle>(null);
  const observeRef = useRef<HTMLDivElement>(null);
  const selected = useMemo<ReadonlySet<BandId>>(() => new Set(band === null ? ALL_BAND_IDS : [band]), [band]);
  const buffer = clip.buffer ?? null;
  const clips = useMemo<TransportClip[]>(() => [{ id: excerpt.excerpt_id, buffer, durationS: excerpt.duration_s }], [excerpt.excerpt_id, excerpt.duration_s, buffer]);
  const transport = useTransport({ clips, wells: [wellRef], observe: observeRef, band: bandEdgesForSelection(selected), pressBeforeBytes: true });

  // Scrubbing while sounding keeps sounding: the next hour plays as soon as its bytes are decoded.
  const keepPlaying = useRef(false);
  const wasPlaying = transport.status === 'playing' || transport.status === 'loading';
  useEffect(() => {
    if (keepPlaying.current && transport.status === 'idle' && clip.status === 'ready') {
      keepPlaying.current = false;
      transport.playPause();
    }
  }, [transport, clip.status]);

  const [announcement, setAnnouncement] = useState('');
  const select = (nextRow: number, nextHour: number) => {
    if (nextRow === row && nextHour === hour) return;
    keepPlaying.current = wasPlaying;
    setRow(nextRow);
    setHour(nextHour);
    const s = manifest.sites[nextRow]!;
    setAnnouncement(`${hourLabel(nextHour)}, ${s.site_id}.`);
  };

  const caption = useMemo<SpectrogramCaption>(
    () => ({
      siteId: excerpt.site_id,
      dataset: manifest.citation.dataset,
      recordedAt: excerpt.recorded_at_recorder_clock,
      durationS: excerpt.duration_s,
      sampleRateHz: excerpt.sample_rate_hz,
      fftSize: SPECTROGRAM_SPEC.fftSize,
    }),
    [excerpt, manifest.citation.dataset],
  );

  const failed = clip.status === 'error';
  const status = failed ? 'error' : transport.status;
  const noWebAudio = transport.status === 'unsupported';
  const wells = useMemo(() => [wellRef], []);
  const regionIds = useMemo(() => [regionIdForSite(site.site_id)], [site.site_id]);
  const sounding = transport.status === 'playing';

  return (
    <div data-testid="reef-day-loaded" data-site={site.site_id} data-hour={hour} data-playing={sounding ? 'true' : 'false'}>
      <div className="px-(--gutter)">
        <ReefDayPicture
          manifest={manifest}
          row={row}
          hour={hour}
          playing={sounding}
          onSelect={select}
          onActivate={() => transport.playPause()}
        />
        <p className="mt-3 max-w-[90ch] text-small text-on-band-muted" data-testid="reef-day-legend">
          Each column is the one minute recorded from the top of that hour; the gaps between are not recorded. Frequency
          runs up each strip from {manifest.axis.frequency.low_hz} Hz to {manifest.axis.frequency.high_hz / 1000} kHz on a
          log scale; dotted lines mark the cited bands at {manifest.bands.low.high_hz} Hz and{' '}
          {manifest.bands.high.low_hz / 1000} kHz. Level {formatDb(manifest.axis.level.db_min)} to{' '}
          {formatDb(manifest.axis.level.db_max)} dB re full scale, uncalibrated, the instrument&apos;s one fixed scale. Times
          are the recorders&apos; local clock, UTC+{manifest.utc_offset_hours} by the file headers; sunrise and sunset are
          computed for the sites&apos; position.
        </p>
      </div>
      <p role="status" className="sr-only" data-live-region="reef-day-hour">
        {announcement}
      </p>

      {/* The chosen hour, opened: its own real spectrogram, transport and bands. */}
      <div ref={observeRef} className="mt-8 border-t border-(--color-well-rule) pt-6" data-testid="reef-day-hour">
        <div className="flex flex-col gap-1 px-(--gutter) md:flex-row md:items-baseline md:gap-4">
          <p className="type-numeral text-title">{hourLabel(hour)}</p>
          <p className="text-on-band-muted">
            {site.site_id} · {site.label.label_original} · {excerpt.duration_s} s from {formatSeconds(entry.excerpt_offset_s)}{' '}
            of the minute · level {formatDb(entry.excerpt_rms_dbfs)} dBFS
          </p>
        </div>
        <div className="mt-4 flex flex-col gap-4">
          <div className="px-(--gutter)">
            {noWebAudio ? (
              <NativeAudioFallback urlPath={excerpt.url_path} label={`Play ${site.site_id} at ${hourLabel(hour)}`} wells={wells} />
            ) : (
              <Transport
                size="medium"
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
              <div className="mt-3 bg-ground p-3 text-ink">
                <ErrorState announce="status" headingLevel={3} title="Sound did not start." body="Press play again." />
              </div>
            ) : null}
          </div>
          <Spectrogram
            ref={wellRef}
            variant="panel"
            source={clip.matrix}
            description={`${excerpt.duration_s} s of the minute recorded at ${site.site_id} from ${hourLabel(hour)} on ${manifest.day}.`}
            caption={caption}
            state={failed ? 'error' : clip.status !== 'ready' ? 'loading' : undefined}
            bands={noWebAudio ? undefined : BAND_HAIRLINES}
            playingBand={noWebAudio ? null : bandEdgesForSelection(selected)}
            onScrub={noWebAudio ? undefined : transport.seek}
          />
          <div className="px-(--gutter)">
            {noWebAudio ? (
              <p data-testid="reef-day-no-web-audio" className="bg-ground p-3 text-ink">
                {NO_WEB_AUDIO_NOTE}
              </p>
            ) : (
              <BandControls
                tone="well"
                selected={selected}
                nyquistHz={excerpt.sample_rate_hz / 2}
                regionIds={regionIds}
                onChange={(next) => setBand(next.size === 1 ? [...next][0]! : null)}
              />
            )}
          </div>
        </div>
      </div>
      <div className="grid gap-6 bg-ground px-(--gutter) py-6 text-ink lg:grid-cols-2" data-testid="reef-day-facts">
        <SourceLine excerpt={excerpt} tone="ground" withChip />
        <ReferenceLabelCluster excerpt={excerpt} />
      </div>
    </div>
  );
}

function formatSeconds(s: number): string {
  return `0:${String(Math.round(s)).padStart(2, '0')}`;
}
