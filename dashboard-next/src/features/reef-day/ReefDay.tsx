'use client';

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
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
  recorderClockNote,
  regionIdForSite,
  useClipSpectrogram,
  useTransport,
  type BandId,
  type SpectrogramCaption,
  type SpectrogramHandle,
  type TransportClip,
} from '@/features/instrument';
import { ErrorState, LoadingState } from '@/features/ui';
import { crackleRange, hourLabel } from './geometry';
import type { CrackleRange } from './geometry';
import { hourAsExcerpt, useReefDayManifest, type ReefDayManifest } from './manifest';
import { REEF_NAMES, ReefDayPicture } from './ReefDayPicture';

const ALL_BAND_IDS = BAND_TABLE.map((band) => band.id);
const BAND_HAIRLINES = [...BAND_TABLE];

/** The first view: the healthy site in the first minute after sunrise, when the crackle is at its strongest. */
const FIRST_VIEW = { site: 'ind_H1', hour: 6 };

/** "At every site …": only what the record says, and only when all four sites agree on the hours. */
export function rangeSentence(range: CrackleRange[]): string {
  const first = range[0];
  if (!first) return '';
  const db = range.map((r) => Math.round(r.rangeDb));
  const span = `${Math.min(...db)} to ${Math.max(...db)} dB`;
  const agree = range.every((r) => r.strongest === first.strongest && r.weakest === first.weakest);
  return agree
    ? `At every site the sound from 2 to 7 kHz was strongest in the ${hourLabel(first.strongest)} minute and weakest at ${hourLabel(first.weakest)}, by ${span}.`
    : `The sound from 2 to 7 kHz varied by ${span} over the day.`;
}

const PHONE = '(max-width: 639px)';
const isPhone = () => typeof window.matchMedia === 'function' && window.matchMedia(PHONE).matches;
function subscribePhone(notify: () => void) {
  if (typeof window.matchMedia !== 'function') return () => undefined;
  const list = window.matchMedia(PHONE);
  list.addEventListener('change', notify);
  return () => list.removeEventListener('change', notify);
}

export interface ReefDayProps {
  /** Heading level of the headline: 1 where this is the page's main picture. */
  headingLevel?: 1 | 2;
}

/**
 * The reef's day (docs/level-up.md): one day of real sound at four reefs as one picture, and the hour you
 * point at, opened underneath. Dragging the picture is the control; letting go plays that minute.
 */
export function ReefDay({ headingLevel = 2 }: ReefDayProps) {
  const manifest = useReefDayManifest();
  const Heading = `h${headingLevel}` as 'h1' | 'h2';
  const heading = (
    <Heading id="reef-day-heading" className="type-display text-display-m text-balance">
      The crackle thins by day.
    </Heading>
  );
  return (
    <section aria-labelledby="reef-day-heading" data-testid="reef-day" className="w-full bg-band text-on-band">
      {manifest.status === 'success' ? (
        <ReefDayLoaded manifest={manifest.data} heading={heading} />
      ) : (
        <div className="flex min-h-[70vh] flex-col gap-6 px-(--gutter) py-8">
          {heading}
          {manifest.status === 'pending' ? (
            <LoadingState label="Loading the day…" />
          ) : (
            <div className="bg-ground p-3 text-ink">
              <ErrorState headingLevel={headingLevel === 1 ? 2 : 3} title="The day could not be loaded." body={manifest.error.message} onRetry={() => void manifest.refetch()} />
            </div>
          )}
        </div>
      )}
    </section>
  );
}

function ReefDayLoaded({ manifest, heading }: { manifest: ReefDayManifest; heading: React.ReactNode }) {
  // What the line points at, and what is loaded to play: dragging moves the first, settling moves the second.
  const [at, setAt] = useState(() => ({ row: Math.max(0, manifest.sites.findIndex((s) => s.site_id === FIRST_VIEW.site)), hour: FIRST_VIEW.hour }));
  const [open, setOpen] = useState(at);
  const phone = useSyncExternalStore(subscribePhone, isPhone, () => false);
  const [band, setBand] = useState<BandId | null>(null);
  const site = manifest.sites[open.row]!;
  const entry = site.hours[open.hour]!;
  const pointed = manifest.sites[at.row]!;
  const excerpt = useMemo(() => hourAsExcerpt(manifest, site, entry), [manifest, site, entry]);
  const clip = useClipSpectrogram(excerpt.url_path);
  const wellRef = useRef<SpectrogramHandle>(null);
  const wells = useMemo(() => [wellRef], []);
  const observeRef = useRef<HTMLDivElement>(null);
  const selected = useMemo<ReadonlySet<BandId>>(() => new Set(band === null ? ALL_BAND_IDS : [band]), [band]);
  const buffer = clip.buffer ?? null;
  const clips = useMemo<TransportClip[]>(() => [{ id: excerpt.excerpt_id, buffer, durationS: excerpt.duration_s }], [excerpt.excerpt_id, excerpt.duration_s, buffer]);
  const transport = useTransport({ clips, wells, observe: observeRef, band: bandEdgesForSelection(selected), pressBeforeBytes: true });
  const sounding = transport.status === 'playing';

  // An hour that should sound as soon as its player exists: the player is rebuilt when the hour changes.
  const wanted = useRef<string | null>(null);
  useEffect(() => {
    if (wanted.current !== excerpt.excerpt_id) return;
    wanted.current = null;
    transport.playPause();
  }, [excerpt.excerpt_id, transport]);

  const show = (row: number, hour: number, play: boolean) => {
    setAt({ row, hour });
    if (row === open.row && hour === open.hour) {
      if (play && transport.status !== 'loading') transport.playPause();
      return;
    }
    if (play) {
      const next = manifest.sites[row]!;
      wanted.current = hourAsExcerpt(manifest, next, next.hours[hour]!).excerpt_id;
    }
    setOpen({ row, hour });
  };

  const caption = useMemo<SpectrogramCaption>(
    () => ({
      siteId: excerpt.site_id,
      dataset: manifest.citation.dataset,
      recordedAt: excerpt.recorded_at_recorder_clock,
      durationS: excerpt.duration_s,
      sampleRateHz: excerpt.sample_rate_hz,
      clockNote: recorderClockNote(excerpt.timezone),
      fftSize: SPECTROGRAM_SPEC.fftSize,
    }),
    [excerpt, manifest.citation.dataset],
  );

  const range = useMemo(() => crackleRange(manifest), [manifest]);
  const failed = clip.status === 'error';
  const noWebAudio = transport.status === 'unsupported';
  const reefName = REEF_NAMES[pointed.status] ?? pointed.status;
  const minuteFrom = `${entry.excerpt_offset_s} to ${entry.excerpt_offset_s + entry.excerpt_s}`;

  return (
    <div ref={observeRef} data-testid="reef-day-loaded" data-site={site.site_id} data-hour={open.hour} data-playing={sounding ? 'true' : 'false'}>
      <div className="grid gap-x-12 gap-y-4 px-(--gutter) pt-6 pb-4 lg:grid-cols-[auto_1fr] lg:items-end">
        {heading}
        <p className="max-w-[60ch] text-small text-pretty text-on-band-muted sm:text-body lg:justify-self-end">
          Four sites on one reef in South Sulawesi, one minute recorded at the top of each hour of 8 September 2022. Brighter is
          stronger sound. {rangeSentence(range)} Press any hour to hear ten seconds of it.
        </p>
      </div>
      <ReefDayPicture
        manifest={manifest}
        row={at.row}
        hour={at.hour}
        playing={sounding}
        second={entry.excerpt_offset_s + (at.row === open.row && at.hour === open.hour ? transport.positionS : 0)}
        heard={{ from: entry.excerpt_offset_s, to: entry.excerpt_offset_s + entry.excerpt_s }}
        onMove={(row, hour) => {
          setAt({ row, hour });
        }}
        onSettle={(row, hour) => show(row, hour, true)}
        onActivate={() => show(at.row, at.hour, true)}
      />
      <div className="px-(--gutter) py-4">
        <div className="flex flex-wrap items-center gap-x-8 gap-y-3">
        <div className="flex items-center gap-x-5" data-testid="reef-day-readout">
          <p className="font-numeral tabular text-display-m leading-none" data-testid="reef-day-time">
            {hourLabel(at.hour)}
          </p>
          <p className="text-body sm:min-w-[14rem]">
            {reefName}
            <span className="block font-data text-small text-on-band-muted">{pointed.site_id}</span>
          </p>
        </div>
        {noWebAudio ? (
          <NativeAudioFallback urlPath={excerpt.url_path} label={`Play ${site.site_id} at ${hourLabel(open.hour)}`} wells={wells} />
        ) : (
          <Transport
            size={phone ? 'compact' : 'medium'}
            tone="band"
            status={failed ? 'error' : transport.status}
            position={transport.positionS}
            duration={transport.durationS || excerpt.duration_s}
            onPlayPause={transport.playPause}
            onStep={transport.step}
            onSeek={transport.seek}
            onRetry={() => window.location.reload()}
            playLabel={`Play ${site.site_id} at ${hourLabel(open.hour)}`}
          />
        )}
        </div>
        {transport.blocked ? (
          <div className="mt-3 bg-ground p-3 text-ink">
            <ErrorState announce="status" headingLevel={3} title="Sound did not start." body="Press play again." />
          </div>
        ) : null}
      </div>

      {/* The chosen hour, opened out on paper: its own spectrogram, bands, source and method. */}
      <div className="bg-ground px-(--gutter) pt-8 pb-10 text-ink" data-testid="reef-day-open-hour">
        <Spectrogram
          ref={wellRef}
          variant="panel"
          source={clip.matrix}
          description={`Seconds ${minuteFrom} of the minute recorded at ${site.site_id} from ${hourLabel(open.hour)}. RMS level ${formatDb(entry.excerpt_rms_dbfs)} dBFS.`}
          caption={caption}
          state={failed ? 'error' : clip.status !== 'ready' ? 'loading' : undefined}
          bands={noWebAudio ? undefined : BAND_HAIRLINES}
          playingBand={noWebAudio ? null : bandEdgesForSelection(selected)}
          onScrub={noWebAudio ? undefined : transport.seek}
        />
        <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-3">
          {noWebAudio ? (
            <p>{NO_WEB_AUDIO_NOTE}</p>
          ) : (
            <BandControls
              selected={selected}
              nyquistHz={excerpt.sample_rate_hz / 2}
              regionIds={[regionIdForSite(site.site_id)]}
              onChange={(next) => setBand(next.size === 1 ? [...next][0]! : null)}
            />
          )}
          <div className="flex flex-col gap-4">
            <SourceLine excerpt={excerpt} tone="ground" withChip />
            <ReferenceLabelCluster excerpt={excerpt} compact />
          </div>
          <div className="flex flex-col gap-3 text-body text-muted" data-testid="reef-day-method">
            <p>
              Each column of the day is the one minute recorded from the top of that hour. The other 59 were not recorded, and one day
              is not every day. Pitch runs up each strip from {manifest.axis.frequency.low_hz} Hz to{' '}
              {manifest.axis.frequency.high_hz / 1000} kHz on the mel scale; the opened recording above uses an even scale.
            </p>
            <p>
              The recorders are not calibrated against each other: compare hours along a strip, not brightness between sites. This one
              read {entry.recorder_temp_c.toFixed(1)} °C inside its case at {hourLabel(open.hour)}. Thin constant lines at 1 and 1.5 kHz,
              clearest at ind_N1, are probably the recorder. Sunrise and sunset are calculated for the site.
            </p>
            <details>
              <summary className="flex min-h-11 cursor-pointer items-center font-semibold text-ink underline underline-offset-2">What the notes rest on</summary>
              <ul className="mt-2 flex flex-col gap-2">
                {manifest.notes.map((note) => (
                  <li key={note.hour}>
                    <span className="font-semibold text-ink">
                      {hourLabel(note.hour)}, {note.text}.
                    </span>{' '}
                    {note.basis}
                  </li>
                ))}
              </ul>
            </details>
          </div>
        </div>
      </div>
    </div>
  );
}
