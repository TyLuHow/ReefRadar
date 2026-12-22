'use client';

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { MAGMA_LUT } from '@/features/instrument';
import { StatusMark } from '@/features/ui';
import {
  clockX,
  dayHeight,
  dayLayout,
  frequencyY,
  hourAt,
  hourLabel,
  hourWidth,
  hourX,
  rowAt,
  rowY,
  type DayLayout,
} from './geometry';
import type { ReefDayManifest } from './manifest';

/**
 * The reef's day: four real reefs (rows, degraded to healthy) across one day (columns, one real minute
 * from the top of each hour), drawn from the quantised levels in the manifest's images with the
 * instrument's one magma scale. Painted once per size; a selection only redraws the hour line. Nothing
 * animates while idle. The canvas is decorative for assistive technology: the slider beside it carries
 * the same choice in words.
 */
export interface ReefDayPictureProps {
  manifest: ReefDayManifest;
  row: number;
  hour: number;
  /** Hour currently sounding, if any: drawn as a solid stylus; otherwise the selection is an outline. */
  playing: boolean;
  onSelect: (row: number, hour: number) => void;
  /** Enter or Space on the slider. */
  onActivate: () => void;
}

const STATUS_WORD: Record<string, string> = {
  degraded: 'Degraded',
  restored_early: 'Restored, under 3 months',
  restored_mid: 'Restored, 32 to 53 months',
  healthy: 'Healthy',
  unknown: 'Unknown',
};

function cssVar(el: Element, name: string, fallback: string): string {
  const v = getComputedStyle(el).getPropertyValue(name).trim();
  return v === '' ? fallback : v;
}

/** Load a site's greyscale level image and paint it with the magma table (level i -> LUT[i]). */
function useColouredImages(manifest: ReefDayManifest): (HTMLCanvasElement | null)[] {
  const [images, setImages] = useState<(HTMLCanvasElement | null)[]>(() => manifest.sites.map(() => null));
  useEffect(() => {
    let cancelled = false;
    manifest.sites.forEach((site, index) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (cancelled) return;
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth;
        canvas.height = img.naturalHeight;
        const ctx = canvas.getContext('2d', { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(img, 0, 0);
        const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
        const px = data.data;
        for (let i = 0; i < px.length; i += 4) {
          const level = px[i]!;
          px[i] = MAGMA_LUT[level * 4]!;
          px[i + 1] = MAGMA_LUT[level * 4 + 1]!;
          px[i + 2] = MAGMA_LUT[level * 4 + 2]!;
          px[i + 3] = 255;
        }
        ctx.putImageData(data, 0, 0);
        setImages((prev) => prev.map((p, j) => (j === index ? canvas : p)));
      };
      img.src = site.image;
    });
    return () => {
      cancelled = true;
    };
  }, [manifest]);
  return images;
}

function useWidth(ref: React.RefObject<HTMLElement | null>): number {
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    setWidth(el.clientWidth);
    const ro = new ResizeObserver((entries) => setWidth(Math.round(entries[0]!.contentRect.width)));
    ro.observe(el);
    return () => ro.disconnect();
  }, [ref]);
  return width;
}

export function ReefDayPicture({ manifest, row, hour, playing, onSelect, onActivate }: ReefDayPictureProps) {
  const frameRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLCanvasElement>(null);
  const width = useWidth(frameRef);
  const images = useColouredImages(manifest);
  const layout = useMemo<DayLayout | null>(() => (width > 0 ? dayLayout(width, manifest.sites.length) : null), [width, manifest.sites.length]);
  const height = layout ? dayHeight(layout) : 0;
  const { low_hz: lowHz, high_hz: highHz } = manifest.axis.frequency;
  const cols = manifest.axis.time.columns_per_hour;

  // The base: the day itself, the band edges and the ruler. Redrawn only when the size or images change.
  useEffect(() => {
    const canvas = baseRef.current;
    if (!canvas || !layout) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(layout.width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const well = cssVar(canvas, '--color-well', '#0b0d12');
    const ink = cssVar(canvas, '--color-well-ink', '#f4efe6');
    const muted = cssVar(canvas, '--color-well-muted', '#9a958c');
    const rule = cssVar(canvas, '--color-well-rule', '#3a3d45');
    ctx.fillStyle = well;
    ctx.fillRect(0, 0, layout.width, height);

    const hw = hourWidth(layout);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    manifest.sites.forEach((_, r) => {
      const image = images[r];
      for (let h = 0; h < 24; h++) {
        const x = hourX(layout, h);
        const y = rowY(layout, r);
        if (image) ctx.drawImage(image, h * cols, 0, cols, image.height, x, y, hw, layout.rowHeight);
        else {
          ctx.fillStyle = rule;
          ctx.globalAlpha = 0.35;
          ctx.fillRect(x, y, hw, layout.rowHeight);
          ctx.globalAlpha = 1;
        }
      }
      // The two cited band edges as hairlines across the whole day.
      ctx.save();
      ctx.strokeStyle = ink;
      ctx.globalAlpha = 0.22;
      ctx.setLineDash([2, 4]);
      ctx.lineWidth = 1;
      for (const hz of [manifest.bands.low.high_hz, manifest.bands.high.low_hz]) {
        const fy = Math.round(frequencyY(layout, r, hz, lowHz, highHz)) + 0.5;
        ctx.beginPath();
        ctx.moveTo(0, fy);
        ctx.lineTo(layout.width, fy);
        ctx.stroke();
      }
      ctx.restore();
    });

    // The ruler: an hour tick on every column, a label every 3 hours (every 6 when narrow), and the
    // sunrise and sunset fix marks, like the fix marks along the top edge of an echo-sounder record.
    ctx.font = `${layout.width < 640 ? 10 : 11}px ${cssVar(canvas, '--dir-font-data', 'ui-monospace')}`;
    ctx.textBaseline = 'alphabetic';
    const step = layout.width < 640 ? 6 : 3;
    for (let h = 0; h <= 24; h++) {
      const x = h === 24 ? layout.width - 0.5 : Math.round(hourX(layout, h)) + 0.5;
      ctx.strokeStyle = rule;
      ctx.globalAlpha = 1;
      ctx.beginPath();
      ctx.moveTo(x, layout.ruler - (h % step === 0 ? 8 : 4));
      ctx.lineTo(x, layout.ruler);
      ctx.stroke();
      if (h % step === 0 && h < 24) {
        ctx.fillStyle = muted;
        ctx.textAlign = 'left';
        ctx.fillText(hourLabel(h), x + 3, layout.ruler - 10);
      }
    }
    for (const [name, clock] of [
      ['sunrise', manifest.sun.sunrise],
      ['sunset', manifest.sun.sunset],
    ] as const) {
      const x = Math.round(clockX(layout, clock)) + 0.5;
      if (!Number.isFinite(x)) continue;
      ctx.strokeStyle = ink;
      ctx.beginPath();
      ctx.moveTo(x, layout.ruler - 14);
      ctx.lineTo(x, layout.ruler);
      ctx.stroke();
      ctx.fillStyle = ink;
      ctx.textAlign = name === 'sunrise' ? 'left' : 'right';
      ctx.fillText(`${name} ${clock}`, name === 'sunrise' ? x + 4 : x - 4, layout.ruler - 22);
    }
  }, [layout, height, images, manifest, cols, lowHz, highHz]);

  // The overlay: the hour line through every reef and the chosen hour's outline. Cheap to redraw.
  useEffect(() => {
    const canvas = overlayRef.current;
    if (!canvas || !layout) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(layout.width * dpr);
    canvas.height = Math.round(height * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, layout.width, height);
    const playhead = cssVar(canvas, '--color-playhead', '#f4efe6');
    const focus = cssVar(canvas, '--color-focus-on-well', '#f4efe6');
    const hw = hourWidth(layout);
    const cx = Math.round(hourX(layout, hour) + hw / 2) + 0.5;
    ctx.strokeStyle = playhead;
    ctx.lineWidth = 1;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.moveTo(cx, layout.ruler - 6);
    ctx.lineTo(cx, height);
    ctx.stroke();
    // The stylus: a small solid triangle on the ruler when sounding, hollow when only chosen.
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(cx - 5, layout.ruler - 7);
    ctx.lineTo(cx + 5, layout.ruler - 7);
    ctx.lineTo(cx, layout.ruler - 1);
    ctx.closePath();
    if (playing) {
      ctx.fillStyle = playhead;
      ctx.fill();
    } else {
      ctx.strokeStyle = playhead;
      ctx.stroke();
    }
    const x = Math.round(hourX(layout, hour)) + 0.5;
    const y = Math.round(rowY(layout, row)) + 0.5;
    ctx.strokeStyle = focus;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - 1, y - 1, Math.round(hw) + 1, layout.rowHeight + 1);
  }, [layout, height, row, hour, playing]);

  const dragging = useRef(false);
  const pick = useCallback(
    (event: PointerEvent<HTMLDivElement>) => {
      if (!layout) return;
      const rect = event.currentTarget.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      const r = rowAt(layout, y);
      onSelect(r ?? row, hourAt(layout, x));
    },
    [layout, onSelect, row],
  );

  const site = manifest.sites[row]!;
  const status = STATUS_WORD[site.status] ?? site.status;
  const valueText = `${hourLabel(hour)} at ${site.site_id}, ${status}. Sunrise ${manifest.sun.sunrise}, sunset ${manifest.sun.sunset}.`;

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    let next: [number, number] | null = null;
    switch (event.key) {
      case 'ArrowLeft':
        next = [row, Math.max(0, hour - 1)];
        break;
      case 'ArrowRight':
        next = [row, Math.min(23, hour + 1)];
        break;
      case 'ArrowUp':
        next = [Math.max(0, row - 1), hour];
        break;
      case 'ArrowDown':
        next = [Math.min(manifest.sites.length - 1, row + 1), hour];
        break;
      case 'Home':
        next = [row, 0];
        break;
      case 'End':
        next = [row, 23];
        break;
      case 'PageUp':
        next = [row, Math.max(0, hour - 3)];
        break;
      case 'PageDown':
        next = [row, Math.min(23, hour + 3)];
        break;
      case 'Enter':
      case ' ':
        event.preventDefault();
        onActivate();
        return;
      default:
        return;
    }
    event.preventDefault();
    onSelect(next[0], next[1]);
  };

  return (
    <div className="relative grid grid-cols-1 md:grid-cols-[minmax(10rem,13rem)_1fr]" data-testid="reef-day-picture">
      {/* Row labels: on the left from md, a line above the picture on phones. */}
      <ol className="hidden md:flex md:flex-col" style={{ paddingTop: layout?.ruler ?? 36 }} aria-hidden="true">
        {manifest.sites.map((s, r) => (
          <li
            key={s.site_id}
            className="flex flex-col justify-center gap-1 pr-4"
            style={{ height: layout?.rowHeight ?? 128, marginBottom: r < manifest.sites.length - 1 ? (layout?.rowGap ?? 8) : 0 }}
          >
            <span className="flex items-center gap-2 text-on-band">
              <StatusMark status={s.status} size={16} />
              <span className={r === row ? 'font-semibold' : undefined}>{STATUS_WORD[s.status] ?? s.status}</span>
            </span>
            <span className="type-data text-small text-on-band-muted">{s.site_id}</span>
          </li>
        ))}
      </ol>
      <div>
        <p className="mb-2 flex items-center gap-2 text-on-band md:hidden" aria-hidden="true">
          <StatusMark status={site.status} size={16} />
          <span className="font-semibold">{status}</span>
          <span className="type-data text-small text-on-band-muted">{site.site_id}</span>
        </p>
        <div
          ref={frameRef}
          role="slider"
          tabIndex={0}
          aria-label="Hour of the day and reef"
          aria-valuemin={0}
          aria-valuemax={23}
          aria-valuenow={hour}
          aria-valuetext={valueText}
          aria-keyshortcuts="ArrowLeft ArrowRight ArrowUp ArrowDown Home End PageUp PageDown Enter Space"
          data-hour={hour}
          data-row={row}
          data-site={site.site_id}
          onKeyDown={onKeyDown}
          onPointerDown={(event) => {
            dragging.current = true;
            event.currentTarget.setPointerCapture(event.pointerId);
            pick(event);
          }}
          onPointerMove={(event) => {
            if (dragging.current) pick(event);
          }}
          onPointerUp={() => {
            dragging.current = false;
          }}
          onPointerCancel={() => {
            dragging.current = false;
          }}
          className="relative w-full cursor-ew-resize touch-none select-none outline-offset-4 focus-visible:outline-2 focus-visible:outline-(--color-focus-on-well)"
          style={{ height }}
        >
          <canvas ref={baseRef} aria-hidden="true" className="absolute inset-0 h-full w-full" />
          <canvas ref={overlayRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
          {layout ? (
            <div aria-hidden="true" className="pointer-events-none absolute right-2 type-data text-small text-on-band-muted" style={{ top: layout.ruler + 4 }}>
              {Math.round(highHz / 1000)} kHz
            </div>
          ) : null}
          {layout ? (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute right-2 type-data text-small text-on-band-muted"
              style={{ top: rowY(layout, 0) + layout.rowHeight - 18 }}
            >
              {lowHz} Hz
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
