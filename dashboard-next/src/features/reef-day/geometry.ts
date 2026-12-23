/**
 * Pure layout for the reef-day picture: where an hour and a reef sit on the canvas, the inverse for a
 * pointer, the mel frequency axis, the light bar and the day's strongest and weakest hours. No DOM; unit-tested.
 */
import type { ReefDayManifest } from './manifest';

export interface DayLayout {
  width: number;
  /** Height of the ruler above the strips: hour labels, sun marks and the light bar. */
  ruler: number;
  rowHeight: number;
  /** The dark row above each strip that carries its name, so no label covers the sound. */
  rowGap: number;
  rows: number;
  /** Height of the strip of notes below the rows; 0 where there is no room for them. */
  notes: number;
  /** Gap between hour columns, so the picture never pretends the minutes are continuous. */
  hourGap: number;
}

/** The light bar's height at the foot of the ruler. */
export const LIGHT_BAR = 6;

/** The strips share what is left of the first screen under the header, inside limits. */
export function dayLayout(width: number, rows: number, viewportHeight = 900): DayLayout {
  const narrow = width < 640;
  const ruler = narrow ? 44 : 48;
  const rowGap = 26;
  const spare = (viewportHeight - (narrow ? 440 : 300) - (width >= 1024 ? 30 : 0) - ruler - rowGap * rows) / rows;
  const [least, most] = narrow ? [72, 104] : [104, 200];
  return { width, ruler, rowHeight: Math.round(Math.min(most, Math.max(least, spare))), rowGap, rows, notes: width >= 1024 ? 30 : 0, hourGap: 1 };
}

export function dayHeight(layout: DayLayout): number {
  return stripsBottom(layout) + layout.notes;
}

/** Bottom of the last strip, where the notes begin. */
export function stripsBottom(layout: DayLayout): number {
  return rowY(layout, layout.rows - 1) + layout.rowHeight;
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
  return layout.ruler + layout.rowGap + row * (layout.rowHeight + layout.rowGap);
}

/** The hour (0 to 23) under an x, clamped; a pointer in a gap belongs to the hour on its left. */
export function hourAt(layout: DayLayout, x: number): number {
  const step = hourWidth(layout) + layout.hourGap;
  return Math.min(23, Math.max(0, Math.floor(x / step)));
}

/** The site under a y, or null on the ruler; a name belongs to the strip under it. */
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

/** The first and last hours whose minute falls between sunrise and sunset. */
export function daylightHours(sun: { sunrise: string; sunset: string }): [number, number] {
  const light = Array.from({ length: 24 }, (_, h) => h).filter((h) => hourLabel(h) >= sun.sunrise && hourLabel(h) <= sun.sunset);
  return [light[0] ?? 6, light[light.length - 1] ?? 18];
}

export interface CrackleRange {
  strongest: number;
  weakest: number;
  /** Strongest over weakest, in dB. */
  rangeDb: number;
}

/**
 * The hours in which the high band is strongest and weakest at each site, and by how much, from the
 * manifest's median levels. It compares minutes at one recorder, never one site with another: the
 * recorders are not calibrated against each other.
 */
export function crackleRange(manifest: Pick<ReefDayManifest, 'sites'>): CrackleRange[] {
  return manifest.sites.map((site) => {
    const sorted = [...site.hours].sort((a, b) => b.band_median_db.high - a.band_median_db.high);
    const first = sorted[0]!;
    const last = sorted[sorted.length - 1]!;
    return { strongest: first.hour, weakest: last.hour, rangeDb: first.band_median_db.high - last.band_median_db.high };
  });
}
