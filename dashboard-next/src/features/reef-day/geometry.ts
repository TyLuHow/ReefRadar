/**
 * Pure layout for the reef-day picture: where an hour and a site sit on the canvas, the inverse for a
 * pointer, the log frequency axis, and the sun marks. No DOM; unit-tested.
 */

export interface DayLayout {
  width: number;
  /** Height of the hour ruler above the rows. */
  ruler: number;
  rowHeight: number;
  rowGap: number;
  rows: number;
  /** Gap between hour columns, so the picture never pretends the minutes are continuous. */
  hourGap: number;
}

export function dayLayout(width: number, rows: number): DayLayout {
  const narrow = width < 640;
  return {
    width,
    ruler: narrow ? 30 : 36,
    rowHeight: narrow ? 76 : width < 1100 ? 104 : 128,
    rowGap: narrow ? 6 : 8,
    rows,
    hourGap: width < 520 ? 0 : 1,
  };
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

/** The x of a clock time ("05:59") on the day axis: inside its hour column, in proportion. */
export function clockX(layout: DayLayout, clock: string): number {
  const [h, m] = clock.split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return Number.NaN;
  return hourX(layout, h) + (hourWidth(layout) * m) / 60;
}

export function rowY(layout: DayLayout, row: number): number {
  return layout.ruler + row * (layout.rowHeight + layout.rowGap);
}

/** The hour (0 to 23) under an x, clamped; a pointer in a gap belongs to the hour on its left. */
export function hourAt(layout: DayLayout, x: number): number {
  const step = hourWidth(layout) + layout.hourGap;
  return Math.min(23, Math.max(0, Math.floor(x / step)));
}

/** The site row under a y, or null on the ruler; a gap belongs to the row above it. */
export function rowAt(layout: DayLayout, y: number): number | null {
  if (y < layout.ruler) return null;
  const step = layout.rowHeight + layout.rowGap;
  return Math.min(layout.rows - 1, Math.max(0, Math.floor((y - layout.ruler) / step)));
}

/** The y inside a row of a frequency on the log axis [lowHz, highHz]; top of the row is highHz. */
export function frequencyY(layout: DayLayout, row: number, hz: number, lowHz: number, highHz: number): number {
  const f = Math.min(highHz, Math.max(lowHz, hz));
  const t = (Math.log(highHz) - Math.log(f)) / (Math.log(highHz) - Math.log(lowHz));
  return rowY(layout, row) + t * layout.rowHeight;
}

export function hourLabel(hour: number): string {
  return `${String(hour).padStart(2, '0')}:00`;
}
