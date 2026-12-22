'use client';

import clsx from 'clsx';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { Slider, type SliderTone } from '@/features/ui';
import { formatMix, formatMix3, type MixLetters } from './compare-math';

/**
 * Crossfader (DS-05, UI-SPEC "CompareDeck"): the A/B slider of the compare deck. It is the kit
 * Slider (0 to 100 in steps of 5) named "Mix between A and B", with the value written as words
 * ("50% A, 50% B"), and a large italic "A" and "B" either side. The letters are decorative: the
 * slider's name and value text already say what each end means.
 *
 * Keys: arrows move 5 (one step), Home and End go to the ends (from React Aria), and PageUp and
 * PageDown move 20. The kit Slider moves a page by ten steps (50 here), so this component takes the
 * page keys first, on an ancestor in the capture phase, before the Slider's own handler sees them.
 *
 * The value is a position in [0, 1] (0 is all A, 1 is all B), the same number `useTransport.setMix`
 * and `wellOpacity` take. The audio stays equal-power (cos and sin); the visual dim is the deck's.
 *
 * Three clips (07-09, UI-SPEC A-01): `points={3}` makes it one three-point track named "Mix between
 * recordings", with ticks and the letters A, B, C under 0, 50 and 100 and words "A only", "B only",
 * "C only" at the stops and "70% A, 30% B" or "40% B, 60% C" between them. It can only blend two
 * neighbours: A and C never sound together (`mixGainsN`). Two points is the Phase 4 control unchanged;
 * `letters` renames its ends when the deck's two playable clips are not A and B (a failed row).
 */

export interface CrossfaderProps {
  /** Position in [0, 1]: 0 is all A, 1 is all B. */
  value: number;
  onChange: (value: number) => void;
  isDisabled?: boolean;
  tone?: SliderTone;
  /** Two points (default, the Phase 4 A/B control) or three (A, B and C along one track). */
  points?: 2 | 3;
  /** Two points only: the letters of the two ends. Default A and B. */
  letters?: MixLetters;
  className?: string;
}

/** Arrow step and page step, in percent. */
export const CROSSFADER_STEP = 5;
export const CROSSFADER_PAGE_STEP = 20;

const toPercent = (x: number) => Math.min(100, Math.max(0, Math.round(x * 100)));

const THREE_STOPS = [
  { letter: 'A', at: 0 },
  { letter: 'B', at: 50 },
  { letter: 'C', at: 100 },
] as const;

export function Crossfader({ value, onChange, isDisabled = false, tone = 'light', points = 2, letters = ['A', 'B'], className }: CrossfaderProps) {
  const percent = toPercent(value);

  function onKeyDownCapture(event: ReactKeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'PageUp' && event.key !== 'PageDown') return;
    const target = event.target;
    if (!(target instanceof HTMLInputElement) || target.type !== 'range') return;
    event.preventDefault();
    event.stopPropagation();
    if (isDisabled) return;
    const next = toPercent((percent + (event.key === 'PageUp' ? CROSSFADER_PAGE_STEP : -CROSSFADER_PAGE_STEP)) / 100);
    if (next !== percent) onChange(next / 100);
  }

  const letter = clsx('type-display text-title shrink-0 select-none', tone === 'well' ? 'text-well-ink' : 'text-ink');

  if (points === 3) {
    return (
      <div data-crossfader="" data-points="3" className={clsx('flex flex-col', className)} onKeyDownCapture={onKeyDownCapture}>
        <Slider
          className="min-w-0"
          label="Mix between recordings"
          minValue={0}
          maxValue={100}
          step={CROSSFADER_STEP}
          value={percent}
          onChange={(next) => onChange(next / 100)}
          formatValueText={(next) => formatMix3(next / 100)}
          formatEndLabel={() => ''}
          isDisabled={isDisabled}
          tone={tone}
        />
        {/* Ticks and letters under 0, 50 and 100, on the track's own inset. Decorative: the value text names the position. */}
        <div aria-hidden="true" data-crossfader-stops="" className="relative mx-2.5 h-9">
          {THREE_STOPS.map((stop) => (
            <span
              key={stop.letter}
              className="absolute top-0 flex -translate-x-1/2 flex-col items-center"
              style={{ insetInlineStart: `${stop.at}%` }}
            >
              <span className={clsx('h-2 w-px', tone === 'well' ? 'bg-well-ink' : 'bg-ink')} />
              <span className={letter}>{stop.letter}</span>
            </span>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div data-crossfader="" className={clsx('flex items-center gap-4', className)} onKeyDownCapture={onKeyDownCapture}>
      <span aria-hidden="true" className={letter}>
        {letters[0]}
      </span>
      <Slider
        className="min-w-0 flex-1"
        label={`Mix between ${letters[0]} and ${letters[1]}`}
        minValue={0}
        maxValue={100}
        step={CROSSFADER_STEP}
        value={percent}
        onChange={(next) => onChange(next / 100)}
        formatValueText={(next) => formatMix(next / 100, letters)}
        formatEndLabel={(next) => (next === 0 ? `All ${letters[0]}` : `All ${letters[1]}`)}
        isDisabled={isDisabled}
        tone={tone}
      />
      <span aria-hidden="true" className={letter}>
        {letters[1]}
      </span>
    </div>
  );
}
