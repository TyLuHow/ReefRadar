'use client';

import clsx from 'clsx';
import type { Map as MapLibreMap } from 'maplibre-gl';
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type MouseEvent,
  type PointerEvent,
} from 'react';
import { createPortal } from 'react-dom';
import type { ContractSite } from '@/features/contract';
import { HABITAT_STATUSES, STATUS_FILL_CLASS, STATUS_PATH, countBy, type HabitatStatus } from '@/features/ui';
import { clusterLabel, markGroupLabel, markLabel } from './atlas-copy';
import { firstById, lastById, nextByCone, type ArrowKey, type MarkPositions } from './cone-nav';
import { deriveClusters, type Cluster } from './derive';
import { HEXAGON_SIZE, MARK_SPACING, hexagonPath, zoomLevelOf, type ZoomLevel } from './geometry';
import { clusterSlug } from './ids';
import { resolveOffsets } from './offsets';
import { useExploreStore } from './store';
import { useSelection } from './url-state';

/**
 * MarkLayer (06-01, 06-05, UI-SPEC "Atlas: place lens", RESEARCH Patterns 2 and 3): every mark is a real
 * `<button>` in a DOM overlay. MapLibre draws the basemap and the camera only.
 *
 * - The layer is portalled into `map.getCanvasContainer()` (as MapLibre's own Marker is), so wheel and
 *   drag that start on a mark bubble to MapLibre's handlers. The layer itself is `pointer-events: none`
 *   and only the buttons take pointer events.
 * - Positions are written imperatively: `transform` from `map.project()` on mount and on every `move`,
 *   through a refs map. It is never in JSX (React would overwrite it on re-render) and never React state
 *   per frame.
 *
 * Semantic zoom (06-05): below WORLD_MAX_ZOOM one flat-top hexagon per place that still has filtered
 * sites (at the mean position of those sites, carrying the filtered count and a status strip); from there
 * to CLUSTER_MAX_ZOOM the hexagons also carry the place name; from CLUSTER_MAX_ZOOM individual site marks
 * replace them. Clusters are the contract's regions (`deriveClusters`), not spatial clustering.
 *
 * - Acoustic reference: status fill, 1 px ink outline and a ground casing. Location only: ground fill and
 *   a dashed 2 px stroke in the status colour, so a location-only site differs from an acoustic one by
 *   its dash and from `unknown` by nothing but the dash (never by colour). A mark's colour is its own
 *   contract status and nothing else.
 * - A hexagon is none of the five status shapes. Its strip is sized by counts only (no derived colour).
 * - The selected site's mark grows to 24 and carries a 3 px accent ring of 44 px diameter; a hexagon
 *   carries the ring when it is the selected cluster or holds the selected site. A selected site that
 *   the filters hide stays drawn: on its own at the sites level, and (when its place has no hexagon)
 *   as a site mark at the hexagon levels.
 * - Site hit area: a 44 px circle through an `::after` expansion of the 24 px box (a circle, so at the
 *   24 px minimum spacing no neighbour's area reaches another mark's centre). Selecting never moves focus.
 * - Overlaps (06-05): on `moveend` and whenever the marks change, `resolveOffsets` spreads marks closer than
 *   their spacing (hexagons 48 px, site marks 24 px, 32 px on coarse pointers); each displaced mark draws
 *   a 1 px ink leader line to a 6 px ink cross at its true position, and `onDisplacedChange` tells the
 *   Atlas when to show its caption. Between moveends the offsets are fixed screen px that follow the camera.
 */

/** Stroke colour of a location-only mark: literal classes so Tailwind's scanner sees them. */
const STROKE_CLASS: Record<HabitatStatus, string> = {
  degraded: 'stroke-hab-degraded',
  restored_early: 'stroke-hab-restored-early',
  restored_mid: 'stroke-hab-restored-mid',
  healthy: 'stroke-hab-healthy',
  unknown: 'stroke-hab-unknown',
};

/** Movement (px) between pointer down and click above which the click is the end of a drag, not a selection. */
const DRAG_TOLERANCE_PX = 5;

/** Half the side (px) of a site button and of a hexagon button: the offset from a mark's true position to its top-left. */
const SITE_HALF = 12;
const HEXAGON_HALF = HEXAGON_SIZE / 2;

/** Code-point order, so the first mark is stable across locales. */
function byId(a: ContractSite, b: ContractSite): number {
  return a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0;
}

function MarkGlyph({ site, size }: { site: ContractSite; size: 20 | 24 }) {
  const status = site.status;
  const path = STATUS_PATH[status];
  const locationOnly = site.reference_role === 'location_only';
  const unknown = status === 'unknown';
  return (
    <svg width={size} height={size} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="overflow-visible">
      {/* The casing: a ground-coloured stroke under the mark so it reads on any tile. */}
      <path d={path} fill="none" className="stroke-ground" strokeWidth={4} strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      {locationOnly ? (
        <path
          d={path}
          className={clsx('fill-ground', STROKE_CLASS[status])}
          strokeWidth={2}
          strokeDasharray="3 2"
          vectorEffect="non-scaling-stroke"
        />
      ) : unknown ? (
        <path
          d={path}
          className={clsx('fill-mark-fill-unknown', STROKE_CLASS[status])}
          strokeWidth={2.5}
          vectorEffect="non-scaling-stroke"
        />
      ) : (
        <path d={path} className={clsx(STATUS_FILL_CLASS[status], 'stroke-mark-outline')} strokeWidth={1} vectorEffect="non-scaling-stroke" />
      )}
    </svg>
  );
}

/** Box (px) of the hexagon glyph: the hexagon, its casing and the strip beneath it. */
const GLYPH_HEIGHT = 52;
const STRIP_Y = 46;
const STRIP_HEIGHT = 6;
const STRIP_X = 2;
const STRIP_WIDTH = HEXAGON_SIZE - 2 * STRIP_X;
/** The ring around a hexagon is a larger hexagon drawn in the accent colour. */
const RING_WIDTH = HEXAGON_SIZE + 12;

/**
 * A region hexagon: ground fill, 2 px ink outline, a ground casing, the filtered count centred in the data
 * face, and beneath it a 6 px strip split by status in ordinal order with widths by count. At the regions
 * level the place name sits beside it with a 4 px ground halo (`paint-order: stroke`).
 */
function HexagonGlyph({
  cluster,
  counts,
  showName,
  ringed,
}: {
  cluster: Cluster;
  counts: ReadonlyMap<HabitatStatus, number>;
  showName: boolean;
  ringed: boolean;
}) {
  const total = cluster.sites.length;
  const centre = HEXAGON_HALF;
  const present = HABITAT_STATUSES.filter((status) => (counts.get(status) ?? 0) > 0 && total > 0);
  const segments = present.map((status, index) => {
    // The strip's x for a status is the sum of the widths of the statuses before it (ordinal order).
    const before = present.slice(0, index).reduce((sum, earlier) => sum + (counts.get(earlier) ?? 0), 0);
    return {
      status,
      x: STRIP_X + (STRIP_WIDTH * before) / total,
      width: (STRIP_WIDTH * (counts.get(status) ?? 0)) / total,
    };
  });
  return (
    <svg
      width={HEXAGON_SIZE}
      height={GLYPH_HEIGHT}
      viewBox={`0 0 ${HEXAGON_SIZE} ${GLYPH_HEIGHT}`}
      aria-hidden="true"
      focusable="false"
      className="pointer-events-none absolute left-0 top-0 overflow-visible"
    >
      {ringed ? (
        <path
          data-selected-ring=""
          d={hexagonPath(RING_WIDTH)}
          transform={`translate(${centre} ${centre})`}
          className="fill-none stroke-accent"
          strokeWidth={3}
          strokeLinejoin="round"
        />
      ) : null}
      <g transform={`translate(${centre} ${centre})`}>
        <path d={hexagonPath(HEXAGON_SIZE)} className="fill-none stroke-ground" strokeWidth={6} strokeLinejoin="round" />
        <path d={hexagonPath(HEXAGON_SIZE)} className="fill-ground stroke-ink" strokeWidth={2} strokeLinejoin="round" />
      </g>
      <text
        x={centre}
        y={centre}
        textAnchor="middle"
        dominantBaseline="central"
        data-cluster-count=""
        className="fill-ink font-data text-body tabular font-semibold"
      >
        {total}
      </text>
      <rect x={STRIP_X - 1} y={STRIP_Y - 1} width={STRIP_WIDTH + 2} height={STRIP_HEIGHT + 2} className="fill-ground" />
      {segments.map(({ status, x, width }) => (
        <rect
          key={status}
          data-strip-status={status}
          x={x}
          y={STRIP_Y}
          width={width}
          height={STRIP_HEIGHT}
          className={clsx(STATUS_FILL_CLASS[status], 'stroke-mark-outline')}
          strokeWidth={0.5}
        />
      ))}
      {showName ? (
        <text
          x={HEXAGON_SIZE + 8}
          y={centre}
          dominantBaseline="central"
          data-cluster-name=""
          className="fill-ink stroke-ground font-body text-small"
          strokeWidth={4}
          strokeLinejoin="round"
          style={{ paintOrder: 'stroke' }}
        >
          {cluster.label}
        </text>
      ) : null}
    </svg>
  );
}

export interface MarkLayerProps {
  map: MapLibreMap;
  /** The sites that pass the filters. */
  sites: readonly ContractSite[];
  /** The selected site when the filters hide it: still drawn, with its ring, but in no count. */
  hiddenSelected?: ContractSite;
  selectedId: string | null;
  /** The selected cluster slug (from the URL), or null. */
  clusterId: string | null;
  onSelect: (id: string) => void;
  onSelectCluster: (slug: string) => void;
  /** Called with true while any mark is displaced from its true position (the Atlas then shows its caption). */
  onDisplacedChange?: (displaced: boolean) => void;
}

/** What `place` positions: a mark's true longitude and latitude, half the side of its button and its kind. */
interface Entry {
  key: string;
  kind: 'hexagon' | 'site';
  lng: number;
  lat: number;
  half: number;
}

/** A displaced mark's screen offset (px) from its true position. */
interface Offset {
  dx: number;
  dy: number;
}

/** Half the length (px) of the 6 px cross drawn at a displaced mark's true position. */
const CROSS_HALF = 3;

/** True on devices whose main pointer is coarse (a finger): marks are larger and keep a wider spacing. */
function isCoarsePointer(): boolean {
  return typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches;
}

const siteKey = (site: ContractSite) => `site:${site.site_id}`;
const clusterKey = (cluster: Cluster) => `cluster:${cluster.slug}`;

/** The entry key of the mark that holds `target` (a button or something inside one), or null. */
function markKeyOf(target: EventTarget | null): string | null {
  if (!(target instanceof Element)) return null;
  const mark = target.closest<HTMLElement>('[data-mark]');
  if (mark === null) return null;
  if (mark.dataset.siteId !== undefined) return `site:${mark.dataset.siteId}`;
  if (mark.dataset.cluster !== undefined) return `cluster:${mark.dataset.cluster}`;
  return null;
}

const ARROW_KEYS: ReadonlySet<string> = new Set<ArrowKey>(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

export function MarkLayer({
  map,
  sites,
  hiddenSelected,
  selectedId,
  clusterId,
  onSelect,
  onSelectCluster,
  onDisplacedChange,
}: MarkLayerProps) {
  const elements = useRef(new Map<string, HTMLButtonElement>());
  const leaderLines = useRef(new Map<string, SVGLineElement>());
  const leaderCrosses = useRef(new Map<string, SVGPathElement>());
  // Screen offsets of the displaced marks, written on `moveend` and read on every `move`.
  const offsets = useRef(new Map<string, Offset>());
  const downAt = useRef<{ x: number; y: number } | null>(null);
  const { clearSelection } = useSelection();
  // The mark that holds the one tab stop after the keyboard (or a press) moved it, and the selection it was
  // chosen under: a different selection takes the tab stop back to the selected mark.
  const [roving, setRoving] = useState<{ key: string; selection: string | null } | null>(null);
  const [level, setLevel] = useState<ZoomLevel>(() => zoomLevelOf(map.getZoom()));
  // The keys of the displaced marks (sorted): the leader lines are rendered for exactly these.
  const [displacedKeys, setDisplacedKeys] = useState<string[]>([]);
  const [coarse] = useState(isCoarsePointer);

  // The semantic-zoom level follows the camera; setting an unchanged level is a no-op, so this is not per-frame work.
  useEffect(() => {
    const update = () => setLevel(zoomLevelOf(map.getZoom()));
    update();
    map.on('zoom', update);
    map.on('zoomend', update);
    return () => {
      map.off('zoom', update);
      map.off('zoomend', update);
    };
  }, [map]);

  // MapLibre makes its canvas a tab stop (`tabindex="0"`) for its keyboard handler, which is off here: the
  // arrow keys belong to the marks. A tab stop with no keys behind it only gets in the way, so the marks
  // are the one stop of the map.
  useEffect(() => {
    const canvas = map.getCanvas();
    const before = canvas.getAttribute('tabindex');
    canvas.setAttribute('tabindex', '-1');
    return () => {
      if (before !== null) canvas.setAttribute('tabindex', before);
    };
  }, [map]);

  const all = useMemo(() => (hiddenSelected === undefined ? [...sites] : [...sites, hiddenSelected]).sort(byId), [sites, hiddenSelected]);
  const clusters = useMemo(() => deriveClusters(sites), [sites]);
  const clusterCounts = useMemo(
    () => new Map(clusters.map((cluster) => [cluster.slug, countBy(cluster.sites, (site) => site.status)])),
    [clusters],
  );
  const hexLevel = level !== 'sites';
  const selectedSite = all.find((site) => site.site_id === selectedId);
  // The hexagon that carries the ring: the selected cluster, else the place of the selected site.
  const ringedSlug = clusterId ?? (selectedSite === undefined ? null : clusterSlug(selectedSite.region));
  // At the hexagon levels the selected site is drawn on its own only when no hexagon holds it.
  const orphan =
    hexLevel && hiddenSelected !== undefined && !clusters.some((cluster) => cluster.slug === clusterSlug(hiddenSelected.region))
      ? hiddenSelected
      : undefined;
  const drawnSites = useMemo(() => (hexLevel ? (orphan === undefined ? [] : [orphan]) : all), [hexLevel, orphan, all]);

  const entries = useMemo<Entry[]>(
    () => [
      ...(hexLevel
        ? clusters.map<Entry>((cluster) => ({
            key: clusterKey(cluster),
            kind: 'hexagon',
            lng: cluster.centroid.lng,
            lat: cluster.centroid.lat,
            half: HEXAGON_HALF,
          }))
        : []),
      ...drawnSites.map<Entry>((site) => ({ key: siteKey(site), kind: 'site', lng: site.longitude, lat: site.latitude, half: SITE_HALF })),
    ],
    [hexLevel, clusters, drawnSites],
  );

  /** Where an entry's button goes: its true position now, plus its stored offset when it is displaced. */
  const positionOf = useCallback(
    (entry: Entry) => {
      const anchor = map.project([entry.lng, entry.lat]);
      const offset = offsets.current.get(entry.key);
      return { anchorX: anchor.x, anchorY: anchor.y, x: anchor.x + (offset?.dx ?? 0), y: anchor.y + (offset?.dy ?? 0), displaced: offset !== undefined };
    },
    [map],
  );

  /** Write every button's transform, and every leader line and cross, from the camera now. Never React state. */
  const place = useCallback(() => {
    for (const entry of entries) {
      const element = elements.current.get(entry.key);
      if (element === undefined) continue;
      const { anchorX, anchorY, x, y, displaced } = positionOf(entry);
      // The button's centre is the mark's drawn position.
      element.style.transform = `translate3d(${x - entry.half}px, ${y - entry.half}px, 0)`;
      if (!displaced) continue;
      const line = leaderLines.current.get(entry.key);
      if (line !== undefined) {
        line.setAttribute('x1', String(x));
        line.setAttribute('y1', String(y));
        line.setAttribute('x2', String(anchorX));
        line.setAttribute('y2', String(anchorY));
      }
      const cross = leaderCrosses.current.get(entry.key);
      if (cross !== undefined) {
        cross.setAttribute(
          'd',
          `M${anchorX - CROSS_HALF} ${anchorY - CROSS_HALF}L${anchorX + CROSS_HALF} ${anchorY + CROSS_HALF}M${anchorX - CROSS_HALF} ${anchorY + CROSS_HALF}L${anchorX + CROSS_HALF} ${anchorY - CROSS_HALF}`,
        );
      }
    }
  }, [entries, positionOf]);

  /**
   * Resolve overlaps on screen (06-05): hexagons with the hexagon spacing and site marks with the fine or
   * coarse spacing, each kind on its own. Runs when the marks change and on `moveend`, never per frame.
   */
  const recompute = useCallback(() => {
    const next = new Map<string, Offset>();
    for (const [kind, spacing] of [
      ['hexagon', MARK_SPACING.hexagon],
      ['site', coarse ? MARK_SPACING.coarse : MARK_SPACING.fine],
    ] as const) {
      const points = entries.filter((entry) => entry.kind === kind).map((entry) => {
        const { x, y } = map.project([entry.lng, entry.lat]);
        return { id: entry.key, x, y };
      });
      for (const item of resolveOffsets(points, spacing)) {
        if (item.displaced) next.set(item.id, { dx: item.x - item.anchorX, dy: item.y - item.anchorY });
      }
    }
    offsets.current = next;
    const keys = [...next.keys()].sort();
    setDisplacedKeys((previous) => (previous.length === keys.length && previous.every((key, index) => key === keys[index]) ? previous : keys));
    onDisplacedChange?.(keys.length > 0);
    place();
  }, [coarse, entries, map, onDisplacedChange, place]);

  useLayoutEffect(() => {
    // The camera is an external system: resolve once for the marks just committed, then on each moveend.
    const sync = () => recompute();
    sync();
    map.on('moveend', sync);
    map.on('resize', sync);
    map.on('move', place);
    return () => {
      map.off('moveend', sync);
      map.off('resize', sync);
      map.off('move', place);
    };
  }, [map, recompute, place]);

  // The leader lines of newly displaced marks exist after this commit: give them their coordinates.
  useLayoutEffect(() => {
    place();
  }, [displacedKeys, place]);

  const register = useCallback(
    (entry: Entry) => (element: HTMLButtonElement | null) => {
      if (element === null) {
        elements.current.delete(entry.key);
        return;
      }
      elements.current.set(entry.key, element);
      const { x, y } = positionOf(entry);
      element.style.transform = `translate3d(${x - entry.half}px, ${y - entry.half}px, 0)`;
    },
    [positionOf],
  );

  const onDown = (event: PointerEvent) => {
    downAt.current = { x: event.clientX, y: event.clientY };
  };
  /** True when the click that just arrived is the end of a drag that began on a mark (the mark moved with the map). */
  const endsDrag = (event: MouseEvent): boolean => {
    const down = downAt.current;
    downAt.current = null;
    // A click with no pointer behind it (Enter or Space on a focused mark) is never the end of a drag.
    if (event.detail === 0) return false;
    return down !== null && Math.hypot(event.clientX - down.x, event.clientY - down.y) > DRAG_TOLERANCE_PX;
  };

  /** The marks drawn now, at the centre they are drawn at (after overlap offsets), keyed by entry key. */
  const currentPositions = (): Map<string, { x: number; y: number }> =>
    new Map(entries.map((entry) => [entry.key, positionOf(entry)]));

  const focusMark = (key: string) => {
    // preventScroll: the map container clips its overlay, and scrolling it would shear the marks off the map.
    elements.current.get(key)?.focus({ preventScroll: true });
  };

  /** True when the mark's centre is inside the map container. */
  const isOnScreen = (point: { x: number; y: number }): boolean => {
    const container = map.getContainer();
    return point.x >= 0 && point.y >= 0 && point.x <= container.clientWidth && point.y <= container.clientHeight;
  };

  // Roving tabindex: the selected mark, else the first by id, is the one tab stop of the group; the mark the
  // keyboard moved to holds it until the selection changes.
  const selectionToken = clusterId ?? selectedId;
  const entryKeys = entries.map((entry) => entry.key);
  const firstKey = entryKeys.reduce<string | null>((first, key) => (first === null || key < first ? key : first), null);
  const tabStopKey =
    roving !== null && roving.selection === selectionToken && entryKeys.includes(roving.key)
      ? roving.key
      : selectedSite !== undefined && entryKeys.includes(siteKey(selectedSite))
        ? siteKey(selectedSite)
        : ringedSlug !== null && entryKeys.includes(`cluster:${ringedSlug}`)
          ? `cluster:${ringedSlug}`
          : firstKey;

  /**
   * Keyboard on the group (UI-SPEC "Keyboard (one composite)"): arrows move focus to the nearest visible mark
   * in that direction, Home and End to the first and last by id, Escape clears the selection. Enter and Space
   * are the button's own click, so they select through the same path as a press. Handled keys do not scroll
   * the page; keys with a modifier are the browser's (Alt+Left is Back).
   */
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const from = markKeyOf(event.target);
    if (from === null) return;
    if (ARROW_KEYS.has(event.key)) {
      event.preventDefault();
      const positions = currentPositions();
      // Only marks the visitor can see: a mark beyond the edge would take focus out of sight.
      const visible: MarkPositions = new Map([...positions].filter(([key, point]) => key === from || isOnScreen(point)));
      const next = nextByCone(from, event.key as ArrowKey, visible);
      if (next !== null) focusMark(next);
      return;
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault();
      const positions = currentPositions();
      const target = event.key === 'Home' ? firstById(positions) : lastById(positions);
      if (target !== null) focusMark(target);
      return;
    }
    if (event.key === 'Escape' && (selectedId !== null || clusterId !== null)) {
      event.preventDefault();
      clearSelection();
    }
  };

  /** Focus entering a mark makes it the tab stop; a mark focused beyond the map's edge is brought into view. */
  const onFocusIn = (event: FocusEvent) => {
    const key = markKeyOf(event.target);
    if (key === null) return;
    setRoving({ key, selection: selectionToken });
    const entry = entries.find((candidate) => candidate.key === key);
    if (entry === undefined || isOnScreen(positionOf(entry))) return;
    useExploreStore.getState().requestCamera({ kind: 'center', center: [entry.lng, entry.lat], zoom: map.getZoom() });
  };

  return createPortal(
    <div
      data-mark-layer=""
      data-level={level}
      role="group"
      aria-label={markGroupLabel(level)}
      onKeyDown={onKeyDown}
      onFocus={onFocusIn}
      className="pointer-events-none absolute inset-0"
    >
      {/* Leader lines: under the marks, hidden from assistive technology (each mark's name says everything). */}
      <svg aria-hidden="true" focusable="false" className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible">
        {displacedKeys.map((key) => (
          <g key={key}>
            <line
              ref={(element) => {
                if (element === null) leaderLines.current.delete(key);
                else leaderLines.current.set(key, element);
              }}
              data-leader={key}
              className="stroke-ink"
              strokeWidth={1}
            />
            <path
              ref={(element) => {
                if (element === null) leaderCrosses.current.delete(key);
                else leaderCrosses.current.set(key, element);
              }}
              data-anchor-cross={key}
              className="fill-none stroke-ink"
              strokeWidth={1}
            />
          </g>
        ))}
      </svg>
      {hexLevel
        ? clusters.map((cluster) => {
            const entry = entries.find((candidate) => candidate.key === clusterKey(cluster))!;
            const counts = clusterCounts.get(cluster.slug)!;
            return (
              <button
                key={cluster.slug}
                ref={register(entry)}
                type="button"
                data-mark=""
                data-cluster={cluster.slug}
                aria-pressed={cluster.slug === clusterId}
                aria-label={clusterLabel(cluster, counts)}
                tabIndex={entry.key === tabStopKey ? 0 : -1}
                onPointerDown={onDown}
                onClick={(event) => {
                  if (endsDrag(event)) return;
                  onSelectCluster(cluster.slug);
                }}
                className={clsx(
                  'pointer-events-auto absolute left-0 top-0 block size-11 cursor-pointer p-0',
                  'after:absolute after:-inset-0.5 after:content-[""]',
                  cluster.slug === ringedSlug && 'z-10',
                )}
              >
                <HexagonGlyph cluster={cluster} counts={counts} showName={level === 'regions'} ringed={cluster.slug === ringedSlug} />
              </button>
            );
          })
        : null}
      {drawnSites.map((site) => {
        const selected = site.site_id === selectedId;
        const entry = entries.find((candidate) => candidate.key === siteKey(site))!;
        return (
          <button
            key={site.site_id}
            ref={register(entry)}
            type="button"
            data-mark=""
            data-site-id={site.site_id}
            data-location-only={site.reference_role === 'location_only' ? '' : undefined}
            aria-pressed={selected}
            aria-label={markLabel(site)}
            tabIndex={entry.key === tabStopKey ? 0 : -1}
            onPointerDown={onDown}
            onClick={(event) => {
              // A drag that began on this mark ends over it too (the mark moved with the map): not a selection.
              if (endsDrag(event)) return;
              onSelect(site.site_id);
            }}
            className={clsx(
              'pointer-events-auto absolute left-0 top-0 flex size-6 cursor-pointer items-center justify-center p-0',
              // The 44 px hit area is a circle (radius 22) so that, at the 24 px minimum spacing, no neighbour's
              // hit area reaches this mark's centre: every centre is hit by its own mark only (named exemption E-1).
              'after:absolute after:-inset-2.5 after:rounded-full after:content-[""]',
              selected && 'z-10',
            )}
          >
            <MarkGlyph site={site} size={selected || coarse ? 24 : 20} />
            {selected ? (
              <span
                aria-hidden="true"
                data-selected-ring=""
                className="pointer-events-none absolute left-1/2 top-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-accent"
              />
            ) : null}
          </button>
        );
      })}
    </div>,
    map.getCanvasContainer(),
  );
}
