'use client';

import clsx from 'clsx';
import { useEffect, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react';
import { getCitation } from '@/lib/citations';
import { BAND_TABLE, type BandId } from './band-table';
import { BandToggle, formatBandRange } from './BandToggle';
import { RegionNotes } from './RegionNotes';
import type { RegionId } from './region-sources';
import { doiUrl, safeHttpsUrl } from './safe-url';

/**
 * BandControls (LISTEN-04, 07-10, UI-SPEC "Frequency bands", N-8): the one band control every playback surface
 * reuses. It is the BandToggle over `BAND_TABLE` with, under it:
 *  - a polite line that says what is playing ("Playing the whole recording (both bands on)." or
 *    "Playing Low, 50 to 800 Hz only."), always visible;
 *  - the citation line, each study name linked to its DOI;
 *  - a disclosure "What published studies report in each band" holding the region notes of every region among
 *    the clips on the surface and the gap sentence (800 Hz to 2 kHz belongs to neither band);
 *  - on a level-matched surface with one band selected, the line that level matching was measured on the whole
 *    recording.
 * Every number in those lines is computed from `BAND_TABLE` (T-07-23); none is typed. Level matching is never
 * re-run per band, so a band alone is quieter than the whole and the surface says so.
 *
 * At least one band stays on. The group refuses to deselect the last one (it never reports an empty selection);
 * the refusal is detected here, on the wrapper, and announced in a polite region: "At least one band stays on."
 *
 * The Phase 4 fixtures page keeps using BandToggle directly, so its text and baselines are unchanged.
 */

export interface BandControlsProps {
  selected: ReadonlySet<BandId>;
  onChange: (next: Set<BandId>) => void;
  /** The recording's top frequency in hertz (a band that starts at or above it is disabled by the toggle). */
  nyquistHz: number;
  /** The regions of the clips on this surface; one RegionNotes each, in this order, repeats dropped. */
  regionIds: readonly RegionId[];
  tone?: 'light' | 'well';
  /** True on a level-matched surface (compare, ladder): adds the one-band level note. */
  levelMatched?: boolean;
  className?: string;
}

export const BAND_NOTES_SUMMARY = 'What published studies report in each band';
export const BAND_LEVEL_NOTE = 'Level matching was measured on the whole recording. One band alone sounds quieter than the whole.';
export const LAST_BAND_NOTE = 'At least one band stays on.';
const PLAYING_ALL = 'Playing the whole recording (both bands on).';

/** How long the refusal stays in the live region, so a second refusal is announced again. */
const REFUSAL_CLEAR_MS = 4000;

/** "Low, 50 to 800 Hz", from the table. */
export function bandName(id: BandId): string {
  const band = BAND_TABLE.find((entry) => entry.id === id);
  if (band === undefined) return id;
  return `${band.label}, ${formatBandRange(band.lowHz, band.highHz)}`;
}

/** What is playing for a selection: the whole recording when both bands (or, never, none) are on, else the one band. */
export function playingLine(selected: ReadonlySet<string>): string {
  const picked = BAND_TABLE.filter((band) => selected.has(band.id));
  if (picked.length === 0 || picked.length === BAND_TABLE.length) return PLAYING_ALL;
  return `Playing ${bandName(picked[0]!.id)} only.`;
}

/** "Both bands on plays everything, including 800 Hz to 2 kHz, which neither band covers." The gap comes from the table. */
export function bandGapSentence(): string {
  const ordered = [...BAND_TABLE].sort((a, b) => a.lowHz - b.lowHz);
  const first = ordered[0]!;
  const last = ordered[ordered.length - 1]!;
  return `Both bands on plays everything, including ${formatBandRange(first.highHz, last.lowHz)}, which neither band covers.`;
}

/** The citation ids the table rests on, once each, in table order. */
function citationIds(): string[] {
  return [...new Set(BAND_TABLE.flatMap((band) => band.citationIds))];
}

const LINK = 'text-accent underline underline-offset-2 wrap-anywhere';

function CitationLine() {
  const parts: ReactNode[] = [];
  citationIds().forEach((id, index, all) => {
    const record = getCitation(id);
    const href = record.doi ? safeHttpsUrl(doiUrl(record.doi)) : undefined;
    if (index > 0) parts.push(index === all.length - 1 ? ' and ' : ', ');
    parts.push(
      href === undefined ? (
        <span key={id} className="wrap-anywhere">
          {record.short}
        </span>
      ) : (
        // The line reads exactly "Bands from A and B."; the new-tab notice is in the link's name, not its text.
        <a key={id} href={href} target="_blank" rel="noopener noreferrer" className={LINK} data-citation-id={id} aria-label={`${record.short} (opens in a new tab)`}>
          {record.short}
        </a>
      ),
    );
  });
  return (
    <p data-testid="band-citation" data-inline-links="" className="text-body wrap-anywhere text-muted">
      {'Bands from '}
      {parts}
      {'.'}
    </p>
  );
}

export function BandControls({ selected, onChange, nyquistHz, regionIds, tone = 'light', levelMatched = false, className }: BandControlsProps) {
  const [refusal, setRefusal] = useState('');
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const picked = BAND_TABLE.filter((band) => selected.has(band.id));
  const single = picked.length === 1;
  const regions = [...new Set(regionIds)];

  /** A press on the only pressed segment changes nothing (the group refuses an empty selection): say why. */
  function refuseIfLast(target: EventTarget) {
    if (!single || !(target instanceof Element)) return;
    const button = target.closest('button');
    if (button === null || button.getAttribute('aria-pressed') !== 'true') return;
    const group = button.closest('[role="toolbar"]');
    if (group === null || group.querySelectorAll('button[aria-pressed="true"]').length !== 1) return;
    clearTimeout(timer.current);
    setRefusal(LAST_BAND_NOTE);
    timer.current = setTimeout(() => setRefusal(''), REFUSAL_CLEAR_MS);
  }

  function onClickCapture(event: ReactMouseEvent<HTMLDivElement>) {
    refuseIfLast(event.target);
  }

  function onKeyDownCapture(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key === 'Enter' || event.key === ' ') refuseIfLast(event.target);
  }

  return (
    <div
      data-testid="band-controls"
      className={clsx('flex flex-col gap-2', className)}
      onClickCapture={onClickCapture}
      onKeyDownCapture={onKeyDownCapture}
    >
      <BandToggle
        tone={tone}
        bands={[...BAND_TABLE]}
        nyquistHz={nyquistHz}
        selectedKeys={selected}
        onSelectionChange={(keys) => {
          const next = new Set(BAND_TABLE.filter((band) => keys.has(band.id)).map((band) => band.id));
          // A refused press (the last band) comes back as the same selection: report nothing.
          if (next.size === selected.size && [...next].every((id) => selected.has(id))) return;
          onChange(next);
        }}
        help={
          <p aria-live="polite" data-testid="band-playing-line" className="wrap-anywhere">
            {playingLine(selected)}
          </p>
        }
      />
      <p role="status" aria-live="polite" data-live-region="band-refusal" className="sr-only">
        {refusal}
      </p>
      {/* On the dark band the text lines sit in a light box (the same treatment as the notices), so their links keep contrast. */}
      <div className={clsx('flex flex-col gap-2', tone === 'well' && 'bg-ground p-3 text-ink')}>
        <CitationLine />
        <details data-testid="band-notes">
          <summary className="flex min-h-11 cursor-pointer items-center text-body font-semibold underline underline-offset-2">{BAND_NOTES_SUMMARY}</summary>
          <div className="mt-2 flex flex-col gap-4">
            <p data-testid="band-gap" className="text-body wrap-anywhere">
              {bandGapSentence()}
            </p>
            {regions.map((regionId) => (
              <RegionNotes key={regionId} regionId={regionId} />
            ))}
          </div>
        </details>
        {levelMatched && single ? (
          <p data-testid="band-level-note" className="text-body wrap-anywhere text-muted">
            {BAND_LEVEL_NOTE}
          </p>
        ) : null}
      </div>
    </div>
  );
}
