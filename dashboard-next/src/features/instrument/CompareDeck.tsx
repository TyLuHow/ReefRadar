'use client';

import clsx from 'clsx';
import { Fragment, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react';
import { EmptyState, ToggleGroup, ToggleGroupItem, useReducedMotion } from '@/features/ui';
import { ColourBar, formatDb } from './ColourBar';
import { CompareRow, type CompareRowData, type CompareSlot } from './CompareRow';
import { Crossfader } from './Crossfader';
import { SPECTROGRAM_SPEC } from './dsp';
import { durationsMatch, formatGain, levelMatchGains, specsMatch, stopFor, wellOpacityN } from './compare-math';
import type { SpectrogramHandle } from './Spectrogram';
import { Transport, type TransportDisplayStatus } from './Transport';
import { UnequalLengthError, mixGainsN } from './audio-engine';
import { useTransport, type TransportClip } from './useTransport';

/**
 * CompareDeck (DS-05, DS-06, UI-SPEC "CompareRow and CompareDeck"): two or three real recordings, A, B and C,
 * all audible, on ONE colour scale, with one shared playhead and one crossfader.
 *
 * Fair comparison, enforced here and not left to the caller (T-04-16-01, T-04-16-02):
 * - One scale. The wells share the fixed range of the spectrogram spec only when every matrix was
 *   computed with the same analysis settings (`specsMatch`). When they differ the deck shows
 *   "These recordings use different analysis settings, so they cannot share one colour scale." and
 *   draws no wells: it never rescales either one.
 * - One length. Clips play together only when they are the same length (`durationsMatch`); nothing is
 *   stretched. The audio engine refuses unequal clips as well (UnequalLengthError).
 * - Matched playback level, attenuation only. Gains come from the manifest RMS (`levelMatchGains`,
 *   target = the quietest clip), so no clip is ever played louder than its original. Each row prints
 *   "Level matched: {rms} dB RMS, gain {gain} dB" and the deck discloses that original levels differ.
 *   A clip with no RMS in the manifest is not matched, and the deck says so.
 * - No auto-gain, no per-clip colour scaling, no model output: only labels the dataset assigned.
 *
 * Audio is `useTransport` over every playable clip: one AudioContext, all sources started on the same
 * frame, `setMix` with `mixGainsN` gains (two clips: cos and sin; three: neighbours only, so A and C never
 * sound together) multiplied by ONE level-matching gain per clip, and one playhead clock that writes every
 * well through its handle (no per-frame React state). The crossfader is also the dim of the wells the mix
 * moves away from: continuity motion, a switch at the middle of each half with no ramp under reduced motion.
 *
 * The "Listening to" switch (07-09, UI-SPEC A-01) and the slot letters ("Listen to B") are the "listening
 * focus": choosing one cuts to that clip alone (mix 0, 0.5 or 1), marks its row with the ink bar and announces
 * "Listening to B", without moving the playhead; moving the crossfader afterwards clears the mark, because the
 * mix no longer says "B alone". While focus is inside the deck the keys 1, 2 and 3 choose A, B and C (A-16,
 * WCAG 2.1.4: they do nothing elsewhere and the hint says so). The mix is derived, not mirrored: the listening
 * slot (when set) decides the position, otherwise the blended position does, so the mark and the slider can
 * never disagree when a row arrives or fails and the number of playable clips changes.
 */

export interface CompareDeckProps {
  /** Two or three rows, in slot order. At least two must be ready, with their bytes, for the audio to be enabled. */
  rows: CompareRowData[];
  /** The clips' bytes for the audio engine, matched by `id === row.identity.clipId` (never by site: two clips can share one). */
  clips: TransportClip[];
  onAdd?: (slot: CompareSlot) => void;
  onRetry?: (slot: CompareSlot) => void;
  onRemove?: (slot: CompareSlot) => void;
  /** Initial crossfader position in [0, 1]. Default 0.5. */
  defaultMix?: number;
  /** Initial listening focus. Absent means none. */
  defaultListening?: CompareSlot;
  /**
   * 07-09 (LISTEN-05): the line under the deck names the method, the excerpt length and each clip's change in dB
   * (computed from the manifest RMS) instead of the shorter Phase 4 sentence. Default false.
   */
  methodDisclosure?: boolean;
  /** 07-09: extra controls drawn in the strip after the colour bar (the /listen band toggle). */
  stripExtras?: ReactNode;
  /** Fixtures page only: draw hover or focus on every row. */
  forcedRowState?: 'hover' | 'focus';
  /** Fixtures page only: draw the deck as playing at this position; the transport then does nothing. */
  forcedPlaying?: { positionS: number };
  className?: string;
}

const DIFFERENT_SCALES = 'These recordings use different analysis settings, so they cannot share one colour scale.';
const DIFFERENT_LENGTHS = 'These recordings are different lengths, so they cannot be played together. Nothing is stretched to fit.';
const SAME_RECORDING = 'Two slots hold the same recording, so there is nothing to compare by ear. Choose a different recording for one of them.';
const DISCLOSURE =
  'Playback levels are matched to the same RMS level so clips can be compared at similar volume. Original recording levels differ and are not shown by loudness.';
const DISCLOSURE_UNMATCHED =
  'Playback levels are not matched, because a recording has no RMS level in the manifest. Original recording levels differ and are not shown by loudness.';
const HINT = 'Space play or pause · 1, 2, 3 listen to A, B, C · Left and right arrows move one 5 s window';
const NOTICE = 'border-s-[3px] border-ink ps-3 text-small font-semibold text-ink';

const isNumber = (value: number | undefined): value is number => typeof value === 'number';

/** The keys name the slot letter, not a position: with B failed, 3 still means C and 2 does nothing. */
const KEY_SLOT: Record<string, CompareSlot> = { '1': 'A', '2': 'B', '3': 'C' };

/** "Levels are matched by average (RMS) level over each whole 30 s excerpt. ..." with each clip's change in dB (UI-SPEC "Level disclosure"). */
function methodText(durationS: number, changes: { slot: string; gainDb: number }[]): string {
  const change = changes.map((entry) => `${entry.slot} ${formatGain(entry.gainDb)} dB`).join(', ');
  return (
    `Levels are matched by average (RMS) level over each whole ${Number(durationS.toFixed(1))} s excerpt. ` +
    `Each clip is only turned down, to the quietest clip's level. Change: ${change}. ` +
    "Matching levels does not make clips equally loud to the ear, and the levels are not calibrated sound pressure."
  );
}

/** True for a key press that is text entry or belongs to a control that uses digits itself. */
function isTextEntry(target: EventTarget): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement) return true;
  return target instanceof HTMLInputElement && target.type !== 'range' && target.type !== 'checkbox' && target.type !== 'radio';
}

export function CompareDeck({
  rows,
  clips,
  onAdd,
  onRetry,
  onRemove,
  defaultMix = 0.5,
  defaultListening,
  methodDisclosure = false,
  stripExtras,
  forcedRowState,
  forcedPlaying,
  className,
}: CompareDeckProps) {
  const containerRef = useRef<HTMLElement>(null);
  const refA = useRef<SpectrogramHandle>(null);
  const refB = useRef<SpectrogramHandle>(null);
  const refC = useRef<SpectrogramHandle>(null);
  const wellRefs = useMemo(() => ({ A: refA, B: refB, C: refC }), []);
  const reduced = useReducedMotion(containerRef);

  // The blended position, used while no clip is the listening focus; see the file comment.
  const [blendX, setBlendX] = useState(defaultMix);
  const [focusSlot, setFocusSlot] = useState<CompareSlot | null>(defaultListening ?? null);

  // The playable clips: every row that is ready with its bytes, in slot order (two or three). A failed or loading
  // row does not blank the deck: the others stay playable. Otherwise the audio stays off.
  const playable = useMemo(() => {
    const entries = rows.flatMap((row) => {
      if (row.state || !row.matrix || !row.identity) return [];
      const clip = clips.find((candidate) => candidate.id === row.identity?.clipId);
      return clip ? [{ row, clip }] : [];
    });
    // The same recording twice would collapse into one engine id and one gain: not a set to compare.
    return entries.length >= 2 && new Set(entries.map((entry) => entry.clip.id)).size === entries.length ? entries : [];
  }, [rows, clips]);
  const sameRecording = useMemo(() => {
    const ids = rows.flatMap((row) => (!row.state && row.matrix && row.identity ? [row.identity.clipId] : []));
    return new Set(ids).size < ids.length;
  }, [rows]);
  const count = playable.length;
  const slotIndex = (slot: CompareSlot) => playable.findIndex((entry) => entry.row.slot === slot);

  const focusIndex = focusSlot ? slotIndex(focusSlot) : -1;
  // A listening slot that is not (or no longer) playable is dropped, unless nothing is playable yet (a deck still loading).
  const listening = focusSlot !== null && (focusIndex >= 0 || count < 2) ? focusSlot : null;
  const mix = focusIndex >= 0 ? stopFor(focusIndex, count) : blendX;

  // Level matching from the manifest RMS, only when every playable clip has one.
  const gainsDb = useMemo(() => {
    const rms = playable.map((entry) => entry.row.identity?.rmsDbfs);
    return rms.length > 0 && rms.every(isNumber) ? levelMatchGains(rms) : undefined;
  }, [playable]);
  const gainKey = gainsDb ? gainsDb.join(',') : '';
  const gainByClip = useMemo(() => {
    const map = new Map<string, number>();
    if (gainsDb) playable.forEach((entry, index) => map.set(entry.clip.id, gainsDb[index]));
    return map;
  }, [gainsDb, playable]);

  const matrices = rows.flatMap((row) => (row.matrix && !row.state ? [row.matrix] : []));
  const sameScale = matrices.every((matrix) => specsMatch(matrices[0], matrix));
  const sameLength = durationsMatch(playable.map((entry) => entry.row.matrix?.durationSeconds ?? 0));
  const ready = sameScale && sameLength && count >= 2;

  // useTransport keeps the previous clips while the content (ids, bytes, durations) is the same, so a fresh array is fine.
  const transportClips = ready ? playable.map((entry) => entry.clip) : [];
  const wells = useMemo(() => rows.map((row) => wellRefs[row.slot]), [rows, wellRefs]);
  const transport = useTransport({ clips: transportClips, wells, observe: containerRef, levelGainsDb: gainsDb });
  const applyMix = transport.setMix;

  // Re-apply the crossfader whenever the engine, the clips or the matched levels change: a new engine starts at A alone.
  useEffect(() => {
    applyMix(mix);
  }, [applyMix, mix, gainKey]);

  const anyLoading = rows.some((row) => row.state === 'loading');
  const liveStatus: TransportDisplayStatus = ready ? transport.status : anyLoading ? 'loading' : 'disabled';
  const status: TransportDisplayStatus = forcedPlaying ? 'playing' : liveStatus;
  const position = forcedPlaying ? forcedPlaying.positionS : transport.positionS;
  const duration = (ready ? transport.durationS : 0) || matrices[0]?.durationSeconds || 0;

  const noop = () => undefined;
  const controls = forcedPlaying
    ? { onPlayPause: noop, onStep: noop, onSeek: noop, onScrub: undefined }
    : { onPlayPause: transport.playPause, onStep: transport.step, onSeek: transport.seek, onScrub: transport.seek };

  // A cut: only the gains move (the engine smooths them over 15 ms); the playhead is untouched.
  function chooseListening(slot: CompareSlot) {
    setFocusSlot(slot);
  }

  // 1, 2 and 3 choose A, B and C only while focus is inside the deck (A-16, WCAG 2.1.4); the deck's root is where they are heard.
  function onKeyDown(event: ReactKeyboardEvent<HTMLElement>) {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey || isTextEntry(event.target)) return;
    const slot = KEY_SLOT[event.key];
    if (slot === undefined || !ready || forcedPlaying || slotIndex(slot) < 0) return;
    event.preventDefault();
    chooseListening(slot);
  }

  const dbMin = matrices[0]?.dbMin ?? SPECTROGRAM_SPEC.dbMin;
  const dbMax = matrices[0]?.dbMax ?? SPECTROGRAM_SPEC.dbMax;
  const scaleCaption = `One colour scale for ${rows.length === 2 ? 'both' : 'all'} wells: ${formatDb(dbMin)} to ${formatDb(dbMax)} dB re full scale, uncalibrated.`;
  const lengthNotice = (sameScale && !sameLength) || transport.error instanceof UnequalLengthError;

  return (
    <section
      ref={containerRef}
      data-compare-deck=""
      data-scale={sameScale ? 'shared' : 'different'}
      data-listening={listening ?? undefined}
      aria-label="Compare recordings"
      onKeyDown={onKeyDown}
      className={clsx('flex flex-col gap-6', className)}
    >
      {sameScale ? (
        <>
          {rows.map((row, index) => {
            const gainDb = gainByClip.get(row.identity?.clipId ?? '');
            const identity = row.identity && gainDb !== undefined ? { ...row.identity, gainDb } : row.identity;
            const at = slotIndex(row.slot);
            return (
              <Fragment key={row.slot}>
                <CompareRow
                  {...row}
                  identity={identity}
                  wellRef={wellRefs[row.slot]}
                  playheadSeconds={forcedPlaying?.positionS}
                  dimmed={at >= 0 ? wellOpacityN(count, mix, at, reduced) : undefined}
                  isFocus={listening === row.slot}
                  mixGain={ready && at >= 0 ? (mixGainsN(count, mix)[at] ?? 0).toFixed(3) : undefined}
                  onFocusRow={at < 0 || !ready || forcedPlaying ? undefined : () => chooseListening(row.slot)}
                  onScrub={controls.onScrub}
                  forcedState={forcedRowState}
                  onAdd={onAdd ? () => onAdd(row.slot) : undefined}
                  onRetry={onRetry ? () => onRetry(row.slot) : undefined}
                  onRemove={onRemove ? () => onRemove(row.slot) : undefined}
                />
                {index === 0 ? (
                  <div data-compare-strip="" className="flex flex-wrap items-center gap-x-8 gap-y-4 bg-panel p-5">
                    <Transport
                      size="medium"
                      medium="compare"
                      status={status}
                      position={position}
                      duration={duration}
                      onPlayPause={controls.onPlayPause}
                      onStep={controls.onStep}
                      onSeek={controls.onSeek}
                      onRetry={controls.onPlayPause}
                      playLabel={count > 2 ? 'Play all' : 'Play both'}
                      pauseLabel={count > 2 ? 'Pause all' : 'Pause both'}
                    />
                    {count >= 2 ? (
                      <ToggleGroup
                        aria-label="Listening to"
                        selectionMode="single"
                        disallowEmptySelection
                        selectedKeys={listening ? [listening] : []}
                        onSelectionChange={(keys) => {
                          const next = [...keys][0];
                          const entry = playable.find((candidate) => candidate.row.slot === next);
                          if (entry) chooseListening(entry.row.slot);
                        }}
                        isDisabled={!ready && !forcedPlaying}
                      >
                        {playable.map((entry) => (
                          <ToggleGroupItem key={entry.row.slot} id={entry.row.slot} className="flex-col gap-0 px-4 py-1">
                            <span className="type-display text-title leading-none">{entry.row.slot}</span>
                            <span className="font-data text-eyebrow">{entry.row.identity?.siteId}</span>
                          </ToggleGroupItem>
                        ))}
                      </ToggleGroup>
                    ) : null}
                    <Crossfader
                      value={mix}
                      onChange={(next) => {
                        setBlendX(next);
                        setFocusSlot(null);
                      }}
                      isDisabled={!ready && !forcedPlaying}
                      points={count === 3 ? 3 : 2}
                      letters={count === 2 ? [playable[0].row.slot, playable[1].row.slot] : undefined}
                      className="min-w-64 flex-1"
                    />
                    <ColourBar orientation="horizontal" length={140} labels="ends" tone="surface" />
                    {stripExtras}
                  </div>
                ) : null}
              </Fragment>
            );
          })}
          <p data-scale-caption="" className="text-small text-muted">
            {scaleCaption}
          </p>
          {ready ? (
            <p data-hint="" className="font-data text-eyebrow text-muted [@media(pointer:coarse)]:hidden">
              {HINT}
            </p>
          ) : null}
          {sameRecording ? (
            <p role="status" data-notice="same-recording" className={NOTICE}>
              {SAME_RECORDING}
            </p>
          ) : null}
          {lengthNotice ? (
            <p role="status" data-notice="lengths" className={NOTICE}>
              {DIFFERENT_LENGTHS}
            </p>
          ) : null}
          <p data-disclosure="" className="text-small text-muted">
            {gainsDb !== undefined && methodDisclosure && count >= 2
              ? methodText(
                  playable[0].row.matrix?.durationSeconds ?? 0,
                  playable.map((entry, index) => ({ slot: entry.row.slot, gainDb: gainsDb[index] })),
                )
              : gainsDb !== undefined || count === 0
                ? DISCLOSURE
                : DISCLOSURE_UNMATCHED}
          </p>
        </>
      ) : (
        <div data-notice="scales" role="status">
          <EmptyState title={DIFFERENT_SCALES} body="Neither recording has been rescaled to match the other." />
        </div>
      )}
      <p data-live-region="listening" role="status" className="sr-only">
        {listening ? `Listening to ${listening}` : ''}
      </p>
    </section>
  );
}
