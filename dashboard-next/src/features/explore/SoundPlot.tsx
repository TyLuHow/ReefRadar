'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { useCallback, useLayoutEffect, useRef, useState } from 'react';
import type { ContractSite } from '@/features/contract';
import { ErrorState, LoadingState, Skeleton } from '@/features/ui';
import {
  METHODS_LINK_HREF,
  METHODS_LINK_LABEL,
  axisTitle,
  methodLine,
  projectionFacts,
  type ManifestProjectionSource,
} from './atlas-copy';
import { fitProjection, type PlotBox } from './geometry';

/**
 * SoundPlot (06-09, UI-SPEC "Atlas: sound-space lens"): everything the sound lens draws that is not a mark.
 * It sits under the map (the marks are MarkLayer's, in the map's overlay) and over nothing: `ground` paper,
 * the two 1 px zero lines of the projection, the two axis titles, and the always-on method line. No tick
 * labels, no grid, no contours, no density, no region shading, no cluster outlines and no place names
 * (a "healthy zone" would turn the projection into a classifier). The plot is not a chart of anything but
 * position: equal units per pixel on both axes, no scale claims.
 *
 * The plot area is found by MarkLayer through `data-plot-area`, so the marks and the zero lines come from one
 * `fitProjection` over the same box and the same domain (every contract site, never the filtered set).
 *
 * Fading: the component mounts transparent and goes to opaque on the morph token (`data-shown`), and goes back
 * to transparent when `active` ends; the Atlas unmounts it once the fade has run. While inactive it is inert and
 * hidden from assistive technology, so it never sits in the tab order or the accessibility tree during the fade out.
 */

export interface SoundPlotProps {
  /** True while the sound lens is current; false while the plot fades out on the way back to the map. */
  active: boolean;
  /** The map has not loaded yet: the plot and the tray are skeletons with "Loading plot…". */
  loading: boolean;
  /** Every contract site: the projection's domain. */
  allSites: readonly ContractSite[];
  /** The manifest the explained variance and the embedding dimension are read from. */
  manifest: ManifestProjectionSource | undefined;
  /** A click on empty plot clears the selection. */
  onClear: () => void;
}

/** The plot area's size in px, measured from the element itself so MarkLayer and this component agree. */
function usePlotBox(): [React.RefCallback<HTMLDivElement>, PlotBox | null] {
  const [box, setBox] = useState<PlotBox | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((element: HTMLDivElement | null) => {
    observer.current?.disconnect();
    observer.current = null;
    if (element === null) return;
    const measure = () => {
      const rect = element.getBoundingClientRect();
      setBox((previous) =>
        previous !== null && previous.width === rect.width && previous.height === rect.height
          ? previous
          : { width: rect.width, height: rect.height },
      );
    };
    measure();
    observer.current = new ResizeObserver(measure);
    observer.current.observe(element);
  }, []);
  return [ref, box];
}

/** A title placed at the end of a zero line, kept inside the box with a ground halo so a mark under it stays legible. */
const AXIS_TITLE_CLASS = 'fill-ink stroke-ground font-data text-eyebrow';

export function SoundPlot({ active, loading, allSites, manifest, onClear }: SoundPlotProps) {
  const [plotRef, box] = usePlotBox();
  const rootRef = useRef<HTMLDivElement>(null);
  const [shown, setShown] = useState(false);
  const facts = projectionFacts(manifest);

  // Fade in: the first commit is transparent; a style flush makes that the "before" of the transition, and the
  // state change that follows is the "after". Fade out: `active` ending is the state change.
  useLayoutEffect(() => {
    const root = rootRef.current;
    if (root === null) return;
    if (active) {
      void getComputedStyle(root).opacity;
      const show = () => setShown(true);
      show();
    } else {
      const hide = () => setShown(false);
      hide();
    }
  }, [active]);

  const fit = box === null || facts === null ? null : fitProjection(allSites, box);
  const zeroX = fit === null || box === null ? null : fit.x(0);
  const zeroY = fit === null || box === null ? null : fit.y(0);
  const insideX = zeroX !== null && box !== null && zeroX >= 0 && zeroX <= box.width;
  const insideY = zeroY !== null && box !== null && zeroY >= 0 && zeroY <= box.height;

  return (
    <div
      ref={rootRef}
      data-sound-plot=""
      data-shown={shown ? '' : undefined}
      inert={!active}
      aria-hidden={active ? undefined : true}
      className={clsx(
        'absolute inset-0 z-0 flex min-h-0 flex-col opacity-0 transition-opacity duration-(--duration-atlas-morph) ease-(--ease)',
        'data-shown:opacity-100',
      )}
    >
      <div className="flex min-h-0 flex-1 flex-col">
        <div data-plot-area="" ref={plotRef} onClick={onClear} className="relative min-h-0 min-w-0 flex-1">
          {loading ? (
            <LoadingState label="Loading plot…" className="h-full p-5">
              <Skeleton className="h-full min-h-48 w-full" />
            </LoadingState>
          ) : facts === null ? (
            <div className="p-5">
              <ErrorState announce="status" title="The plot could not be drawn." body="The table has the same sites." />
            </div>
          ) : box !== null ? (
            <svg aria-hidden="true" focusable="false" width={box.width} height={box.height} className="pointer-events-none absolute left-0 top-0">
              {insideX ? <line data-zero-line="x" x1={zeroX} x2={zeroX} y1={0} y2={box.height} className="stroke-rule" strokeWidth={1} /> : null}
              {insideY ? <line data-zero-line="y" x1={0} x2={box.width} y1={zeroY} y2={zeroY} className="stroke-rule" strokeWidth={1} /> : null}
              {/* Component 1 runs along the horizontal zero line: its title is at the right end. */}
              <text
                data-axis-title="1"
                x={box.width - 8}
                y={Math.min(Math.max(insideY ? zeroY! - 8 : 20, 16), box.height - 8)}
                textAnchor="end"
                className={AXIS_TITLE_CLASS}
                strokeWidth={4}
                strokeLinejoin="round"
                style={{ paintOrder: 'stroke' }}
              >
                {axisTitle(0, facts.ratios)}
              </text>
              {/* Component 2 runs along the vertical zero line: its title is at the top end. */}
              <text
                data-axis-title="2"
                x={Math.min(Math.max(insideX ? zeroX! + 8 : 8, 8), box.width - 8)}
                y={16}
                textAnchor="start"
                className={AXIS_TITLE_CLASS}
                strokeWidth={4}
                strokeLinejoin="round"
                style={{ paintOrder: 'stroke' }}
              >
                {axisTitle(1, facts.ratios)}
              </text>
            </svg>
          ) : null}
        </div>
      </div>
      <p data-method-line="" className="border-rule text-small text-muted border-t px-5 py-3">
        {methodLine(manifest)}
        {facts !== null ? (
          <>
            {' '}
            <Link href={METHODS_LINK_HREF} className="text-accent underline underline-offset-2">
              {METHODS_LINK_LABEL}
            </Link>
          </>
        ) : null}
      </p>
    </div>
  );
}
