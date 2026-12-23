'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type RefObject } from 'react';
import { StatusMark } from '@/features/ui';
import { LIGHT_BAR, dayHeight, dayLayout, daylightHours, frequencyY, hourAt, hourLabel, hourWidth, hourX, minuteX, rowAt, rowY, stripsBottom, type DayLayout } from './geometry';
import { loadLevelImage } from './level-image';
import type { ReefDayManifest } from './manifest';

/**
 * The reef's day: four real sites on one reef (strips, degraded to healthy) across one day (columns, one real minute
 * from the top of each hour), drawn from the quantised levels in the manifest's images with the
 * instrument's one magma scale. The record runs edge to edge, with its labels set inside it, like an
 * echo-sounder roll; along the top, a light bar shows the hours of darkness and daylight.
 *
 * Painted once per size; moving only redraws the hour line. Nothing animates while idle. The canvases are
 * decorative for assistive technology: the slider carries the same choice in words.
 *
 * Pressing or dragging moves the line at once (`onMove`); letting go, or resting for a moment while
 * dragging, settles on that hour (`onSettle`), which is when it sounds. A vertical swipe on a touch
 * screen still scrolls the page and settles nothing.
 */
export interface ReefDayPictureProps {
  manifest: ReefDayManifest;
  row: number;
  hour: number;
  playing: boolean;
  /** Second of the recorded minute the stylus stands on. */
  second: number;
  /** The seconds of the minute that play. */
  heard: { from: number; to: number };
  onMove: (row: number, hour: number) => void;
  onSettle: (row: number, hour: number) => void;
  /** Enter or Space on the slider. */
  onActivate: () => void;
}

/** What each strip is, in the dataset's own terms (its label definitions), shortened. */
export const REEF_NAMES: Record<string, string> = {
  degraded: 'Degraded, rubble',
  restored_early: 'Restored under 3 months',
  restored_mid: 'Restored 32 to 53 months',
  healthy: 'Healthy',
  unknown: 'Unknown',
};

/** Dragging this long without moving to another hour counts as settling on it. */
const DWELL_MS = 220;

function cssVar(el: Element, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v === '' ? fallback : v;
}

/** Loads a reef's greyscale level image and paints it with the magma table (level i becomes LUT[i]). */
function useColouredImages(manifest: ReefDayManifest): { images: (HTMLCanvasElement | null)[]; failed: boolean } {
  const [images, setImages] = useState<(HTMLCanvasElement | null)[]>(() => manifest.sites.map(() => null));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let cancelled = false;
    manifest.sites.forEach((site, index) => {
      loadLevelImage(site.image).then(
        (canvas) => {
          if (!cancelled) setImages((prev) => prev.map((p, j) => (j === index ? canvas : p)));
        },
        () => {
          if (!cancelled) setFailed(true);
        },
      );
    });
    return () => {
      cancelled = true;
    };
  }, [manifest]);
  return { images, failed };
}

/** The frame's width and the first screen's height (a phone's toolbar sliding away changes only the height, which is ignored). */
function useFrame(ref: RefObject<HTMLElement | null>): { width: number; viewport: number } {
  const [frame, setFrame] = useState({ width: 0, viewport: 900 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const read = () => setFrame((prev) => (prev.width === el.clientWidth ? prev : { width: el.clientWidth, viewport: window.innerHeight }));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return frame;
}

function prepare(canvas: HTMLCanvasElement, width: number, height: number): CanvasRenderingContext2D | null {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(width * dpr);
  canvas.height = Math.round(height * dpr);
  const ctx = canvas.getContext('2d');
  ctx?.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

export function ReefDayPicture({ manifest, row, hour, playing, second, heard, onMove, onSettle, onActivate }: ReefDayPictureProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const { width, viewport } = useFrame(frameRef);
  const { images, failed } = useColouredImages(manifest);
  const rows = manifest.sites.length;
  const layout = useMemo<DayLayout | null>(() => (width > 0 ? dayLayout(width, rows, viewport) : null), [width, rows, viewport]);
  const height = layout ? dayHeight(layout) : 0;
  const { low_hz: lowHz, high_hz: highHz } = manifest.axis.frequency;
  const cols = manifest.axis.time.columns_per_hour;

  // The record itself, the ruler and the light bar. Redrawn only when the size or the images change.
  useEffect(() => {
    const canvas = baseRef.current;
    if (!canvas || !layout) return;
    const paint = () => {
      const ctx = prepare(canvas, layout.width, height);
      if (!ctx) return;
      const ink = cssVar(canvas, '--dir-on-band', '#f6f3ec');
      const muted = cssVar(canvas, '--dir-on-band-muted', '#b9becb');
      const rule = cssVar(canvas, '--dir-well-rule', '#7a8492');
      const raised = cssVar(canvas, '--dir-well-raised', '#161a22');
      const shade = cssVar(canvas, '--dir-band', '#0b0d12');
      const hw = hourWidth(layout);
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      manifest.sites.forEach((_, r) => {
        const image = images[r];
        for (let h = 0; h < 24; h++) {
          const x = hourX(layout, h);
          const y = rowY(layout, r);
          if (image) ctx.drawImage(image, h * cols, 0, cols, image.height, x, y, hw + (h < 23 ? layout.hourGap : 0), layout.rowHeight);
          else {
            ctx.fillStyle = raised;
            ctx.fillRect(x, y, hw, layout.rowHeight);
          }
        }
        // Every column is its own minute. The hours between the labelled ones are parted more quietly.
        ctx.fillStyle = shade;
        for (let h = 1; h < 24; h++) {
          ctx.globalAlpha = h % 3 === 0 ? 1 : 0.4;
          ctx.fillRect(hourX(layout, h) - layout.hourGap, rowY(layout, r), layout.hourGap, layout.rowHeight);
        }
        ctx.globalAlpha = 1;
      });

      const narrow = layout.width < 640;
      const inset = parseFloat(cssVar(canvas, '--gutter', '16')) || 16;
      ctx.font = `${narrow ? 12 : 13}px ${cssVar(canvas, '--dir-font-data', 'ui-monospace, monospace')}`;
      ctx.textBaseline = 'alphabetic';
      const barY = layout.ruler - LIGHT_BAR - 4;

      // The light bar: open for daylight, solid ground for night, as activity charts in the field draw it.
      // A column is one minute, not an hour, so the bar covers whole columns: those recorded in daylight.
      const [firstLight, lastLight] = daylightHours(manifest.sun);
      const rise = hourX(layout, firstLight);
      const set = hourX(layout, lastLight) + hw;
      ctx.fillStyle = raised;
      ctx.fillRect(0, barY, layout.width, LIGHT_BAR);
      ctx.fillStyle = ink;
      ctx.fillRect(rise, barY, set - rise, LIGHT_BAR);

      const step = narrow ? 6 : 3;
      const marks = ([['sunrise', manifest.sun.sunrise, rise], ['sunset', manifest.sun.sunset, set]] as const)
        .map(([name, clock, x]) => {
          const text = narrow ? clock : `${name} ${clock}`;
          return { text, x, half: ctx.measureText(text).width / 2 + 8 };
        });
      const labelWidth = ctx.measureText('00:00').width;
      for (let h = 0; h < 24; h++) {
        const x = Math.round(hourX(layout, h));
        ctx.fillStyle = rule;
        ctx.fillRect(x, barY - (h % step === 0 ? 8 : 4), 1, h % step === 0 ? 8 : 4);
        // The hour labels give way to the sun's times.
        const labelX = x + (h === 0 ? inset : 5);
        if (h % step === 0 && !marks.some((mark) => labelX + labelWidth > mark.x - mark.half && labelX < mark.x + mark.half)) {
          ctx.fillStyle = muted;
          ctx.textAlign = 'left';
          ctx.fillText(hourLabel(h), labelX, barY - 12);
        }
      }
      ctx.fillStyle = ink;
      ctx.textAlign = 'center';
      for (const mark of marks) ctx.fillText(mark.text, mark.x, barY - 12);

      // The two cited bands, bracketed at the end of every strip and named on the first.
      if (!narrow) {
        ctx.textAlign = 'right';
        ctx.textBaseline = 'middle';
        manifest.sites.forEach((_, r) => {
          for (const { low_hz: lo, high_hz: hi } of [manifest.bands.high, manifest.bands.low]) {
            const top = Math.round(frequencyY(layout, r, hi, lowHz, highHz)) + 0.5;
            const bottom = Math.round(frequencyY(layout, r, lo, lowHz, highHz)) - 0.5;
            const right = layout.width - 8;
            const bracket = () => {
              ctx.beginPath();
              ctx.moveTo(right - 6, top);
              ctx.lineTo(right, top);
              ctx.lineTo(right, bottom);
              ctx.lineTo(right - 6, bottom);
              ctx.stroke();
            };
            ctx.strokeStyle = shade;
            ctx.lineWidth = 4;
            bracket();
            ctx.strokeStyle = ink;
            ctx.lineWidth = 1;
            bracket();
            if (r > 0) continue;
            const text = hi >= 1000 ? `${lo / 1000} to ${hi / 1000} kHz` : `${lo} to ${hi} Hz`;
            const w = ctx.measureText(text).width;
            const mid = (top + bottom) / 2;
            ctx.fillStyle = shade;
            ctx.fillRect(right - 12 - w - 6, mid - 10, w + 12, 20);
            ctx.fillStyle = ink;
            ctx.fillText(text, right - 12, mid + 0.5);
          }
        });
      }

      // Notes under the record, each hung from its hour, as they are pencilled on an echo-sounder roll.
      if (layout.notes > 0) {
        const y = stripsBottom(layout);
        ctx.textAlign = 'left';
        ctx.textBaseline = 'alphabetic';
        ctx.font = `italic 17px ${cssVar(canvas, '--dir-font-display', 'Georgia, serif')}`;
        for (const note of manifest.notes) {
          const x = Math.round(note.hour === 0 ? inset : hourX(layout, note.hour) + hw / 2);
          ctx.fillStyle = rule;
          ctx.fillRect(x, y, 1, 24);
          ctx.fillStyle = ink;
          ctx.fillText(note.text, x + 7, y + 22);
        }
      }
    };
    paint();
    // Canvas text does not repaint by itself when the web font arrives.
    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) paint();
    });
    return () => {
      cancelled = true;
    };
  }, [layout, height, images, manifest, cols, lowHz, highHz]);

  // The stylus: one line through all four reefs, and the chosen minute framed. Cheap to redraw.
  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas || !layout) return;
    const ctx = prepare(canvas, layout.width, height);
    if (!ctx) return;
    const line = cssVar(canvas, '--dir-playhead', '#ffffff');
    const shade = cssVar(canvas, '--dir-band', '#0b0d12');
    const hw = hourWidth(layout);
    const x = hourX(layout, hour);
    const y = rowY(layout, row);
    // While a site sounds, the others step back.
    if (playing) {
      ctx.fillStyle = shade;
      ctx.globalAlpha = 0.45;
      for (let q = 0; q < layout.rows; q++) if (q !== row) ctx.fillRect(0, rowY(layout, q), layout.width, layout.rowHeight);
      ctx.globalAlpha = 1;
    }
    // The frame: a dark keyline outside a white one, so it reads on bright and dark sound alike.
    ctx.lineWidth = 4;
    ctx.strokeStyle = shade;
    ctx.strokeRect(x - 1, y - 1, hw + 2, layout.rowHeight + 2);
    ctx.lineWidth = 2;
    ctx.strokeStyle = line;
    ctx.strokeRect(x, y, hw, layout.rowHeight);
    // The ten seconds that play, marked along the foot of the frame.
    const from = minuteX(layout, hour, heard.from);
    const width10 = minuteX(layout, hour, heard.to) - from;
    ctx.fillStyle = shade;
    ctx.fillRect(from - 1, y + layout.rowHeight - 8, width10 + 2, 7);
    ctx.fillStyle = line;
    ctx.fillRect(from, y + layout.rowHeight - 7, width10, 5);
    // The line stands on the second being heard, solid in the chosen strip and faint through the others, which were
    // recorded in the same minute.
    const cx = Math.round(minuteX(layout, hour, second));
    for (let q = 0; q < layout.rows; q++) {
      ctx.globalAlpha = q === row ? 1 : 0.5;
      ctx.fillStyle = shade;
      ctx.fillRect(cx - 1, rowY(layout, q), q === row ? 4 : 3, layout.rowHeight);
      ctx.fillStyle = line;
      ctx.fillRect(cx, rowY(layout, q), q === row ? 2 : 1, layout.rowHeight);
    }
    ctx.globalAlpha = 1;
    // The cap on the ruler is as wide as the column, because the whole column is one minute; solid when sounding.
    const capY = layout.ruler - LIGHT_BAR - 7;
    ctx.fillStyle = shade;
    ctx.fillRect(x - 2, capY - 2, hw + 4, LIGHT_BAR + 10);
    ctx.lineWidth = 2;
    ctx.strokeStyle = line;
    ctx.strokeRect(x, capY, hw, LIGHT_BAR + 6);
    if (playing) {
      ctx.fillStyle = line;
      ctx.fillRect(x, capY, hw, LIGHT_BAR + 6);
    }
  }, [layout, height, row, hour, playing, second, heard.from, heard.to]);

  const drag = useRef<{ id: number; touch: boolean; row: number; hour: number; settled: boolean } | null>(null);
  const dwell = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(dwell.current), []);

  const settle = useCallback(() => {
    clearTimeout(dwell.current);
    const d = drag.current;
    if (!d || d.settled) return;
    d.settled = true;
    onSettle(d.row, d.hour);
  }, [onSettle]);

  const track = useCallback(
    (event: PointerEvent<HTMLDivElement>, first: boolean) => {
      const d = drag.current;
      if (!layout || !d) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const nextRow = rowAt(layout, event.clientY - rect.top) ?? d.row;
      const nextHour = hourAt(layout, event.clientX - rect.left);
      if (!first && nextRow === d.row && nextHour === d.hour) return;
      d.row = nextRow;
      d.hour = nextHour;
      d.settled = false;
      onMove(nextRow, nextHour);
      clearTimeout(dwell.current);
      if (!first) dwell.current = setTimeout(settle, DWELL_MS);
    },
    [layout, onMove, settle],
  );

  const site = manifest.sites[row]!;
  const valueText = `${hourLabel(hour)}, ${REEF_NAMES[site.status] ?? site.status} site, ${site.site_id}`;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const to: Record<string, [number, number]> = {
      ArrowLeft: [row, hour - 1],
      ArrowRight: [row, hour + 1],
      ArrowUp: [row - 1, hour],
      ArrowDown: [row + 1, hour],
      PageUp: [row, hour - 3],
      PageDown: [row, hour + 3],
      Home: [row, 0],
      End: [row, 23],
    };
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      onActivate();
      return;
    }
    const next = to[event.key];
    if (!next || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    onMove(Math.min(rows - 1, Math.max(0, next[0])), Math.min(23, Math.max(0, next[1])));
  };

  return (
    <div
      ref={frameRef}
      role="slider"
      tabIndex={0}
      aria-label="Hour of the day. Up and Down change the site, Enter plays."
      aria-orientation="horizontal"
      aria-valuemin={0}
      aria-valuemax={23}
      aria-valuenow={hour}
      aria-valuetext={valueText}
      data-testid="reef-day-picture"
      data-ready={images.every((image) => image !== null) ? 'true' : 'false'}
      data-hour={hour}
      data-site={site.site_id}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        if (event.button !== 0) return;
        drag.current = { id: event.pointerId, touch: event.pointerType === 'touch', row, hour, settled: false };
        event.currentTarget.setPointerCapture(event.pointerId);
        // A finger may be starting a scroll: the line waits for a sideways move or a lift.
        if (event.pointerType !== 'touch') track(event, true);
      }}
      onPointerMove={(event) => {
        if (drag.current?.id === event.pointerId) track(event, false);
      }}
      onPointerUp={(event) => {
        const d = drag.current;
        if (d?.id !== event.pointerId) return;
        track(event, d.touch && !d.settled);
        settle();
        drag.current = null;
      }}
      onPointerCancel={() => {
        clearTimeout(dwell.current);
        drag.current = null;
      }}
      className="relative w-full cursor-pointer touch-pan-y select-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-(--dir-focus-on-well)"
      style={{ height: height || undefined, minHeight: height ? undefined : 560 }}
    >
      <canvas ref={baseRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
      <canvas ref={overlayRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
      {layout
        ? manifest.sites.map((s, r) => (
            <p
              key={s.site_id}
              aria-hidden="true"
              className="pointer-events-none absolute left-0 flex items-center gap-2 px-(--gutter) text-small text-on-band"
              style={{ top: rowY(layout, r) - layout.rowGap, height: layout.rowGap }}
            >
              <span className="flex bg-on-band p-0.5">
                <StatusMark status={s.status} size={12} />
              </span>
              {REEF_NAMES[s.status] ?? s.status}
            </p>
          ))
        : null}
      {failed ? (
        <p role="status" className="absolute inset-x-0 bottom-0 bg-ground p-3 text-ink">
          Part of the picture did not load. The recordings still play; reload the page to try the picture again.
        </p>
      ) : null}
    </div>
  );
}
