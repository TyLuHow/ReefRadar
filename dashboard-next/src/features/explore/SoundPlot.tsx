'use client';

import clsx from 'clsx';
import Link from 'next/link';
import { Component, useCallback, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { ContractSite } from '@/features/contract';
import { reportClientError } from '@/features/monitoring';
import { EmptyState, ErrorState, LoadingState, Skeleton } from '@/features/ui';
import {
  METHODS_LINK_HREF,
  METHODS_LINK_LABEL,
  TRAY_EMPTY,
  TRAY_EXPLAINER,
  axisTitle,
  markLabel,
  methodLine,
  oneSiteLine,
  projectionFacts,
  trayHeading,
  type ManifestProjectionSource,
} from './atlas-copy';
import { fitProjection, trayPlacement, type PlotBox } from './geometry';

/**
 * SoundPlot (06-09, UI-SPEC "Atlas: sound-space lens"): everything the sound lens draws that is not a mark.
 * It sits under the map (the marks are MarkLayer's, in the map's overlay) and over nothing: `ground` paper,
 * the two 1 px zero lines of the projection, the two axis titles, the not-positioned tray and the always-on
 * method line. No tick labels, no grid, no contours, no density, no region shading, no cluster outlines and no
 * place names (a "healthy zone" would turn the projection into a classifier). The plot says nothing but
 * position: equal units per pixel on both axes, no scale claims.
 *
 * The plot area and the tray rows' mark cells are found by MarkLayer through `data-plot-area` and
 * `data-tray-mark`, so the marks and the zero lines come from one `fitProjection` over the same box and the
 * same domain (every contract site, never the filtered set), and a location-only site's mark glides to its row.
 *
 * The tray (D-06): the sites with no embedding, ordered by site id and following the filters, each a 44 px
 * button that selects the site. It is a second roving group after the plot's marks (Tab goes marks, then tray;
 * arrows, Home and End move within it). A location-only site is never given a position on the plot.
 *
 * States: loading (skeleton plot and tray, "Loading plot…"), empty (zero lines and axis titles stay, an
 * EmptyState over the plot), one site ("One site: {id}."), and error (no explained variance in the contract:
 * "The plot could not be drawn." with the missing-variance method line; no plot without its caveat). The error
 * state carries a "Show table" button (06-11), and `SoundPlotBoundary` gives a render error the same state.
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
  /** The sites that pass the filters: the tray's rows and the plot's states. */
  sites: readonly ContractSite[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  /** The manifest the explained variance and the embedding dimension are read from. */
  manifest: ManifestProjectionSource | undefined;
  /** A click on empty plot clears the selection. */
  onClear: () => void;
  onClearFilters?: () => void;
  /** The error state's "Show table" action: the Table view has the same sites (06-11). */
  onShowTable?: () => void;
}

const PLOT_ERROR_TITLE = 'The plot could not be drawn.';
const PLOT_ERROR_BODY = 'The table has the same sites.';
const SHOW_TABLE_LABEL = 'Show table';

interface SoundPlotBoundaryProps {
  children: ReactNode;
  /** Called once when the plot threw while rendering (the Atlas then draws no marks over the error). */
  onFailed?: () => void;
  onShowTable?: () => void;
}

/**
 * Catches a render error in the plot (06-11): without it the route error page would replace the whole
 * workspace for a failure that only concerns the sound lens. The same error state as a contract with no
 * explained variance is shown, with the same "Show table" action; the error is reported once through
 * the monitoring module and its message is never shown (the route error-page rule).
 */
export class SoundPlotBoundary extends Component<SoundPlotBoundaryProps, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError(): { failed: boolean } {
    return { failed: true };
  }

  componentDidCatch(error: unknown): void {
    reportClientError(error instanceof Error ? error : new Error('Sound plot render error'), { source: 'error-boundary' });
    this.props.onFailed?.();
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div data-sound-plot-error="" className="bg-ground absolute inset-0 z-0 p-5">
        <ErrorState
          announce="status"
          title={PLOT_ERROR_TITLE}
          body={PLOT_ERROR_BODY}
          onRetry={this.props.onShowTable}
          retryLabel={SHOW_TABLE_LABEL}
        />
      </div>
    );
  }
}

/** An element's size in px, measured from the element itself (so MarkLayer and this component agree). */
function useMeasured(): [React.RefCallback<HTMLElement>, PlotBox | null] {
  const [box, setBox] = useState<PlotBox | null>(null);
  const observer = useRef<ResizeObserver | null>(null);
  const ref = useCallback((element: HTMLElement | null) => {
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

/** Code-point order, so the tray's first row is stable across locales. */
function byId(a: ContractSite, b: ContractSite): number {
  return a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0;
}

export function SoundPlot({
  active,
  loading,
  allSites,
  sites,
  selectedId,
  onSelect,
  manifest,
  onClear,
  onClearFilters,
  onShowTable,
}: SoundPlotProps) {
  const [plotRef, box] = useMeasured();
  const [rootRef, rootBox] = useMeasured();
  const rootElement = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);
  const [trayStop, setTrayStop] = useState<{ id: string; selection: string | null } | null>(null);
  const trayRows = useRef(new Map<string, HTMLButtonElement>());
  const setRoot = useCallback(
    (element: HTMLDivElement | null) => {
      rootElement.current = element;
      rootRef(element);
    },
    [rootRef],
  );
  const facts = projectionFacts(manifest);

  // Fade in: the first commit is transparent; a style flush makes that the "before" of the transition, and the
  // state change that follows is the "after". Fade out: `active` ending is the state change.
  useLayoutEffect(() => {
    const root = rootElement.current;
    if (root === null) return;
    const fade = (visible: boolean) => setShown(visible);
    if (active) void getComputedStyle(root).opacity;
    fade(active);
  }, [active]);

  const fit = box === null || facts === null ? null : fitProjection(allSites, box);
  const zeroX = fit === null || box === null ? null : fit.x(0);
  const zeroY = fit === null || box === null ? null : fit.y(0);
  const insideX = zeroX !== null && box !== null && zeroX >= 0 && zeroX <= box.width;
  const insideY = zeroY !== null && box !== null && zeroY >= 0 && zeroY <= box.height;

  const tray = sites.filter((site) => site.reference_role === 'location_only').sort(byId);
  const placement = trayPlacement(rootBox?.width ?? 0);
  const [only] = sites;

  // The tray's one tab stop: the selected row, else the first; a row the keyboard moved to holds it until the selection changes.
  const trayIds = tray.map((site) => site.site_id);
  const stopId =
    trayStop !== null && trayStop.selection === selectedId && trayIds.includes(trayStop.id)
      ? trayStop.id
      : selectedId !== null && trayIds.includes(selectedId)
        ? selectedId
        : (trayIds[0] ?? null);

  const moveTrayFocus = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const current = event.target instanceof Element ? event.target.closest<HTMLElement>('[data-tray-row]')?.dataset.trayRow : undefined;
    if (current === undefined) return;
    const index = trayIds.indexOf(current);
    const target =
      event.key === 'ArrowDown' || event.key === 'ArrowRight'
        ? trayIds[Math.min(index + 1, trayIds.length - 1)]
        : event.key === 'ArrowUp' || event.key === 'ArrowLeft'
          ? trayIds[Math.max(index - 1, 0)]
          : event.key === 'Home'
            ? trayIds[0]
            : event.key === 'End'
              ? trayIds[trayIds.length - 1]
              : undefined;
    if (target === undefined) return;
    event.preventDefault();
    trayRows.current.get(target)?.focus({ preventScroll: false });
  };

  return (
    <div
      ref={setRoot}
      data-sound-plot=""
      data-shown={shown ? '' : undefined}
      inert={!active}
      aria-hidden={active ? undefined : true}
      className={clsx(
        'absolute inset-0 z-0 flex min-h-0 flex-col opacity-0 transition-opacity duration-(--duration-atlas-morph) ease-(--ease)',
        'data-shown:opacity-100',
      )}
    >
      <div className={clsx('flex min-h-0 flex-1', placement === 'beside' ? 'flex-row' : 'flex-col')}>
        <div data-plot-area="" ref={plotRef} onClick={onClear} className="relative min-h-0 min-w-0 flex-1">
          {loading ? (
            <LoadingState label="Loading plot…" className="h-full p-5">
              <Skeleton className="h-full min-h-48 w-full" />
            </LoadingState>
          ) : facts === null ? (
            <div className="p-5">
              <ErrorState
                announce="status"
                title={PLOT_ERROR_TITLE}
                body={PLOT_ERROR_BODY}
                onRetry={onShowTable}
                retryLabel={SHOW_TABLE_LABEL}
              />
            </div>
          ) : box !== null ? (
            <>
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
              {sites.length === 0 && onClearFilters !== undefined ? (
                // Filters that match nothing: the zero lines and axis titles stay; the message sits over the plot.
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5">
                  <EmptyState
                    className="bg-ground pointer-events-auto max-w-sm"
                    title="No sites match."
                    body="Clear the filters to see all sites."
                    action={{ label: 'Clear filters', onPress: onClearFilters }}
                  />
                </div>
              ) : null}
              {sites.length === 1 && only !== undefined ? (
                <p data-one-site="" role="status" className="text-small text-muted bg-ground pointer-events-none absolute bottom-0 left-0 px-3 py-1">
                  {oneSiteLine(only.site_id)}
                </p>
              ) : null}
            </>
          ) : null}
        </div>
        <section
          data-tray=""
          className={clsx(
            'bg-panel border-rule min-h-0',
            // A placeholder is nothing to scroll to, and a scroll region without a tab stop is out of keyboard reach.
            loading ? 'overflow-hidden' : 'overflow-y-auto',
            placement === 'beside' ? 'w-72 shrink-0 border-s' : 'max-h-[40%] shrink-0 border-t',
          )}
        >
          {loading ? (
            <LoadingState label="Loading plot…" className="p-4">
              <Skeleton className="h-24 w-full" />
            </LoadingState>
          ) : (
            <>
              <h2 data-tray-heading="" className="text-body px-4 pt-4 font-semibold">
                {trayHeading(tray.length)}
              </h2>
              <p className="text-small text-muted px-4 pt-1 pb-2">{tray.length === 0 ? TRAY_EMPTY : TRAY_EXPLAINER}</p>
              {tray.length > 0 ? (
                <div role="group" aria-label="Sites without an acoustic position" onKeyDown={moveTrayFocus}>
                  {tray.map((site) => (
                    <button
                      key={site.site_id}
                      ref={(element) => {
                        if (element === null) trayRows.current.delete(site.site_id);
                        else trayRows.current.set(site.site_id, element);
                      }}
                      type="button"
                      data-tray-row={site.site_id}
                      aria-pressed={site.site_id === selectedId}
                      aria-label={markLabel(site)}
                      tabIndex={site.site_id === stopId ? 0 : -1}
                      onFocus={() => setTrayStop({ id: site.site_id, selection: selectedId })}
                      onClick={() => onSelect(site.site_id)}
                      className={clsx(
                        'flex min-h-11 w-full cursor-pointer items-center gap-3 px-4 text-start',
                        'hover:bg-panel-hover focus-visible:focus-ring-inset',
                        site.site_id === selectedId && 'bg-selected',
                      )}
                    >
                      {/* The cell the site's floating mark glides to (MarkLayer measures it); the mark itself is drawn there. */}
                      <span aria-hidden="true" data-tray-mark={site.site_id} className="size-6 shrink-0" />
                      <span className="flex min-w-0 flex-col py-1">
                        <span className="font-data text-body break-all">{site.site_id}</span>
                        <span className="text-muted text-small">{site.dataset_name}</span>
                      </span>
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
      {/* data-inline-links: the link ends a sentence, so it is an inline target (WCAG 2.5.8); the fixtures target sweep reads this. */}
      <p data-method-line="" data-inline-links="" className="border-rule text-small text-muted border-t px-5 py-3">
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
