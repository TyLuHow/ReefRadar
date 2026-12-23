/**
 * Pure layout for the reef-day picture: where an hour and a reef sit on the canvas, the inverse for a
 * pointer, the mel frequency axis, the light bar and the midnight/noon comparison. No DOM; unit-tested.
 */
import type { ReefDayManifest } from './manifest';

export interface DayLayout {
  width: number;
  /** Height of the ruler above the strips: hour labels, sun marks and the light bar. */
  ruler: number;
  rowHeight: number;
  rowGap: number;
  rows: number;
  /** Gap between hour columns, so the picture never pretends the minutes are continuous. */
  hourGap: number;
}

/** The light bar's height at the foot of the ruler. */
export const LIGHT_BAR = 6;

/** The strips share what is left of the first screen under the header, inside limits. */
export function dayLayout(width: number, rows: number, viewportHeight = 900): DayLayout {
  const narrow = width < 640;
  const ruler = narrow ? 44 : 48;
  const rowGap = narrow ? 3 : 4;
  const spare = (viewportHeight - (narrow ? 420 : 300) - ruler - rowGap * (rows - 1)) / rows;
  const [least, most] = narrow ? [80, 104] : [108, 200];
  return { width, ruler, rowHeight: Math.round(Math.min(most, Math.max(least, spare))), rowGap, rows, hourGap: 1 };
}

export function dayHeight(layout: DayLayout): number {
  return layout.ruler + layout.rows * layout.rowHeight + (layout.rows - 1) * layout.rowGap;
}

/** Width of one hour column, the gaps shared out evenly. */
export function hourWidth(layout: DayLayout): number {
  return (layout.width - 23 * layout.hourGap) / 24;
}

/** Left edge of an hour's column. */
export function hourX(layout: DayLayout, hour: number): number {
  return hour * (hourWidth(layout) + layout.hourGap);
}

/**
 * The x of a clock time ("05:59") on the ruler. The ruler is the day itself: an hour's column starts
 * at its hour, so 05:59 sits just before the 06:00 column. NaN for anything that is not a clock time.
 */
export function clockX(layout: DayLayout, clock: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(clock);
  if (!match) return Number.NaN;
  return hourX(layout, Number(match[1])) + (hourWidth(layout) * Number(match[2])) / 60;
}

/** The x of a second of the recorded minute inside its hour's column (the column is that one minute). */
export function minuteX(layout: DayLayout, hour: number, second: number): number {
  return hourX(layout, hour) + (hourWidth(layout) * Math.min(60, Math.max(0, second))) / 60;
}

export function rowY(layout: DayLayout, row: number): number {
  return layout.ruler + row * (layout.rowHeight + layout.rowGap);
}

/** The hour (0 to 23) under an x, clamped; a pointer in a gap belongs to the hour on its left. */
export function hourAt(layout: DayLayout, x: number): number {
  const step = hourWidth(layout) + layout.hourGap;
  return Math.min(23, Math.max(0, Math.floor(x / step)));
}

/** The reef under a y, or null on the ruler; a gap belongs to the strip above it. */
export function rowAt(layout: DayLayout, y: number): number | null {
  if (y < layout.ruler) return null;
  const step = layout.rowHeight + layout.rowGap;
  return Math.min(layout.rows - 1, Math.max(0, Math.floor((y - layout.ruler) / step)));
}

function mel(hz: number): number {
  return 2595 * Math.log10(1 + hz / 700);
}

/** The y inside a strip of a frequency on the mel axis [lowHz, highHz]; the top of the strip is highHz. */
export function frequencyY(layout: DayLayout, row: number, hz: number, lowHz: number, highHz: number): number {
  const f = Math.min(highHz, Math.max(lowHz, hz));
  return rowY(layout, row) + ((mel(highHz) - mel(f)) / (mel(highHz) - mel(lowHz))) * layout.rowHeight;
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}

/**
 * How much stronger the high band is in the midnight minute than in the noon minute at each reef, in dB,
 * from the manifest's band levels. It compares two minutes at one recorder, never one reef with another:
 * the recorders are not calibrated against each other.
 */
export function midnightOverNoon(manifest: Pick<ReefDayManifest, 'sites'>): number[] {
  return manifest.sites.map((site) => {
    const at = (hour: number) => site.hours.find((h) => h.hour === hour)!.band_mean_db.high;
    return at(0) - at(12);
  });
}
