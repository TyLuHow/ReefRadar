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
import { HABITAT_STATUSES, STATUS_FILL_CLASS, STATUS_PATH, countBy, findSurfaceRoot, type HabitatStatus } from '@/features/ui';
import { SOUND_GROUP_LABEL, chipText, clusterChipText, clusterLabel, markGroupLabel, markLabel } from './atlas-copy';
import { firstById, lastById, nearestMark, nextByCone, type ArrowKey, type MarkPositions } from './cone-nav';
import { deriveClusters, type Cluster } from './derive';
import {
  HEXAGON_SIZE,
  MARK_SPACING,
  fitProjection,
  hexagonPath,
  parseDurationMs,
  zoomLevelOf,
  type ProjectionFit,
  type ZoomLevel,
} from './geometry';
import { focusIsLost, showsChipOnFocus } from './focus';
import { clusterSlug } from './ids';
import { LabelChip } from './LabelChip';
import { resolveOffsets } from './offsets';
import { useExploreStore } from './store';
import { useSelection, type LENSES } from './url-state';

type Lens = (typeof LENSES)[number];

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
 * - Keyboard and pointer (06-07): the group is one tab stop with a roving tabindex; arrows go to the nearest
 *   mark in that direction (`cone-nav.ts`), Home and End to the first and last by id, Escape clears the
 *   selection, Enter and Space are the button's click. One handler on the group, none per mark. Hover sets
 *   the shared `hoveredId` (a 32 px ink ring) and, after 300 ms, shows one aria-hidden label chip; focus shows
 *   the chip at once; touch never does. Where hit areas overlap, a press goes to the mark whose centre is
 *   nearest the pointer (named exemption E-1). Selection never moves focus, except to the mark chosen by E-1.
 *
 * The sound lens (06-09, D-08): the same buttons take their positions from `fitProjection` over the plot area
 * (`[data-plot-area]`, drawn by SoundPlot) instead of the map. The morph is a CSS transform transition that
 * exists only while the layer carries `data-morphing`, so per-frame map moves are never transitioned: on a lens
 * change the attribute is set, a style flush records every mark's current transform as the transition's start,
 * and the new transforms are written in one pass, a straight line for every mark with no per-mark delay. The
 * duration is `--duration-atlas-morph` (0 under reduced motion: nothing animates). Hexagons stay mounted while
 * they fade; location-only sites glide to their tray rows and are then aria-hidden and out of the tab order,
 * so each site has one focusable control. Sound space is never dodged: marks may overlap.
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

/** Room (px) a selected mark's id label needs on its right before it is put on the left instead. */
const LABEL_ROOM_PX = 120;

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
  hovered,
}: {
  cluster: Cluster;
  counts: ReadonlyMap<HabitatStatus, number>;
  showName: boolean;
  ringed: boolean;
  hovered: boolean;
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
      {hovered ? (
        // Hover (06-07, A-22): a 2 px ink ring just outside the hexagon, linked to the row of the same place.
        <path
          data-hover-ring=""
          d={hexagonPath(HEXAGON_SIZE + 8)}
          transform={`translate(${centre} ${centre})`}
          className="fill-none stroke-ink"
          strokeWidth={2}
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
  map: MarkHost;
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
  /** The Atlas lens: marks are placed on the map (`place`) or by their projection coordinates (`sound`). */
  lens: Lens;
  /** Every contract site: the projection's domain, so filtering never slides a mark. */
  domainSites: readonly ContractSite[];
}

/** What `place` positions: a mark's true longitude and latitude, half the side of its button and its kind. */
interface Entry {
  key: string;
  kind: 'hexagon' | 'site';
  lng: number;
  lat: number;
  half: number;
  /** Sites only: the id, the PCA position (null for location-only), and whether the mark is location-only. */
  siteId?: string;
  projection?: { x: number; y: number } | null;
  locationOnly?: boolean;
  /**
   * True for a mark that is on screen but is not a control in this lens: a location-only site in the sound lens
   * (its tray row is the control) and a hexagon fading out. Floating marks are aria-hidden, take no pointer
   * input and are not in the tab order or the arrow navigation.
   */
  floating: boolean;
}

/** Where the sound lens puts marks: the plot's scales, its origin in the layer, and each tray row's mark cell. */
interface SoundGeometry {
  fit: ProjectionFit | null;
  origin: { x: number; y: number };
  /** The plot area's width (px): a selected mark near its right edge puts its id label on the left. */
  width: number;
  tray: Map<string, { x: number; y: number }>;
  /** The top and bottom of the tray's visible part, so a mark whose row is scrolled out of it is not drawn over the page. */
  trayView: { top: number; bottom: number } | null;
}

/** Classes that give a mark its glide, only while the layer carries `data-morphing`; the layer ignores pointer input then. */
const MORPH_TRANSFORM =
  '[[data-morphing]_&]:transition-transform [[data-morphing]_&]:duration-(--duration-atlas-morph) [[data-morphing]_&]:ease-(--ease) [[data-morphing]_&]:pointer-events-none';
const MORPH_OPACITY =
  '[[data-morphing]_&]:transition-opacity [[data-morphing]_&]:duration-(--duration-atlas-morph) [[data-morphing]_&]:ease-(--ease) [[data-morphing]_&]:pointer-events-none';

/** The morph's duration (ms): `--duration-atlas-morph` read from the surface root above `from`, so reduced motion (0ms) reaches it. */
export function morphMs(from: Element): number {
  const surface = findSurfaceRoot(from);
  return surface === null ? 0 : parseDurationMs(getComputedStyle(surface).getPropertyValue('--duration-atlas-morph'));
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

/** Radius (px) of the 44 px circular hit area: a press within it of a mark's centre is a press on that mark. */
const HIT_RADIUS = 22;

/** Delay (ms) before the label chip shows on hover; keyboard focus shows it at once. */
const CHIP_DELAY_MS = 300;

/** The id the rest of the workspace knows a mark by (a site id or a cluster slug): what `hoveredId` carries. */
function idOfKey(key: string): string {
  return key.slice(key.indexOf(':') + 1);
}

/**
 * What the layer needs from the map. The sound lens uses none of the map's drawing, so where the browser cannot
 * draw the map AtlasStage hands in a stand-in over a plain element (WR-03).
 */
export type MarkHost = Pick<MapLibreMap, 'getZoom' | 'on' | 'off' | 'getCanvas' | 'project' | 'getContainer' | 'getCanvasContainer'>;

export function MarkLayer({
  map,
  sites,
  hiddenSelected,
  selectedId,
  clusterId,
  onSelect,
  onSelectCluster,
  onDisplacedChange,
  lens,
  domainSites,
}: MarkLayerProps) {
  const sound = lens === 'sound';
  // The lens the marks are positioned for. It changes in the morph effect below, after the new lens has rendered,
  // so marks that mount for a morph start at the old lens's positions and glide.
  const positionLens = useRef<Lens>(lens);
  const soundGeometry = useRef<SoundGeometry>({ fit: null, origin: { x: 0, y: 0 }, width: 0, tray: new Map(), trayView: null });
  // True from the render that sees a new lens until the glide has run: hexagons and the marks of both lenses stay mounted.
  const [morphing, setMorphing] = useState(false);
  const [seenLens, setSeenLens] = useState<Lens>(lens);
  if (seenLens !== lens) {
    setSeenLens(lens);
    setMorphing(true);
  }
  // Hexagons are opaque in the place lens and fade to and from transparent with the morph.
  const [hexShown, setHexShown] = useState(lens === 'place');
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
  const layerRef = useRef<HTMLDivElement>(null);
  // Hover and the label chip (06-07). `hoverKey` is the mark this layer last set as hovered; the chip is
  // shown for one mark at a time, by hover (after a delay) or by keyboard focus, and hidden while the map moves.
  const hoveredId = useExploreStore((state) => state.hoveredId);
  const setHovered = useExploreStore((state) => state.setHovered);
  const hoverKey = useRef<string | null>(null);
  const hoverTimer = useRef<number | null>(null);
  // `x` and `y` are the mark's centre when the chip was shown, refreshed at every moveend (offsets move then).
  const [chip, setChip] = useState<{ key: string; source: 'hover' | 'focus'; x: number; y: number } | null>(null);
  const [moving, setMoving] = useState(false);
  // What the last input was: a touch never shows the chip, and a press may belong to a nearer mark (E-1).
  const lastPointerType = useRef<string>('keyboard');
  const pressKey = useRef<string | null>(null);
  // The mark that has focus, and whether the focus being given now must leave the camera alone (see the restore below).
  const focusedKey = useRef<string | null>(null);
  const holdCamera = useRef(false);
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

  // The chip would lag behind a moving camera: it is hidden while the map moves and back at the moveend.
  useEffect(() => {
    const start = () => setMoving(true);
    const end = () => setMoving(false);
    map.on('movestart', start);
    map.on('moveend', end);
    return () => {
      map.off('movestart', start);
      map.off('moveend', end);
    };
  }, [map]);

  // A pending hover timer must not fire, and a hover this layer set must not outlive it, after the layer is gone.
  useEffect(
    () => () => {
      if (hoverTimer.current !== null) window.clearTimeout(hoverTimer.current);
      if (hoverKey.current !== null) setHovered(null);
    },
    [setHovered],
  );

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
  // The place lens at a hexagon level draws hexagons; the sound lens never does (they only stay while they fade).
  const placeHex = level !== 'sites';
  const showHexes = placeHex && (!sound || morphing);
  const selectedSite = all.find((site) => site.site_id === selectedId);
  // The hexagon that carries the ring: the selected cluster, else the place of the selected site.
  const ringedSlug = clusterId ?? (selectedSite === undefined ? null : clusterSlug(selectedSite.region));
  // At the hexagon levels the selected site is drawn on its own only when no hexagon holds it.
  const orphan =
    placeHex && hiddenSelected !== undefined && !clusters.some((cluster) => cluster.slug === clusterSlug(hiddenSelected.region))
      ? hiddenSelected
      : undefined;
  // The sound lens draws every site that has a place in it: a location-only site the filters hide has no tray row.
  const soundSites = useMemo(
    () => all.filter((site) => !(site.reference_role === 'location_only' && site.site_id === hiddenSelected?.site_id)),
    [all, hiddenSelected],
  );
  // While the marks glide, the sites of the other lens stay mounted so they have somewhere to come from or go to.
  const drawnSites = useMemo(
    () => (sound ? soundSites : placeHex && !morphing ? (orphan === undefined ? [] : [orphan]) : all),
    [sound, soundSites, placeHex, morphing, orphan, all],
  );

  const entries = useMemo<Entry[]>(
    () => [
      ...(showHexes
        ? clusters.map<Entry>((cluster) => ({
            key: clusterKey(cluster),
            kind: 'hexagon',
            lng: cluster.centroid.lng,
            lat: cluster.centroid.lat,
            half: HEXAGON_HALF,
            floating: sound,
          }))
        : []),
      ...drawnSites.map<Entry>((site) => ({
        key: siteKey(site),
        kind: 'site',
        lng: site.longitude,
        lat: site.latitude,
        half: SITE_HALF,
        siteId: site.site_id,
        projection: site.projection,
        locationOnly: site.reference_role === 'location_only',
        floating: sound && site.reference_role === 'location_only',
      })),
    ],
    [showHexes, sound, clusters, drawnSites],
  );

  /**
   * Where an entry's button goes. Place lens: its true position now, plus its stored offset when displaced. Sound
   * lens: its projection coordinates on the plot, or its tray row's mark cell for a location-only site; sound space
   * has no offsets (a displaced mark would falsify position). Hexagons are always on the map.
   */
  const positionOf = useCallback(
    (entry: Entry) => {
      if (entry.kind === 'site' && positionLens.current === 'sound') {
        const { fit, origin, tray } = soundGeometry.current;
        const point =
          entry.locationOnly === true
            ? tray.get(entry.siteId ?? '')
            : fit !== null && entry.projection != null
              ? { x: origin.x + fit.x(entry.projection.x), y: origin.y + fit.y(entry.projection.y) }
              : undefined;
        if (point !== undefined) return { anchorX: point.x, anchorY: point.y, x: point.x, y: point.y, displaced: false };
      }
      const anchor = map.project([entry.lng, entry.lat]);
      const offset = offsets.current.get(entry.key);
      return { anchorX: anchor.x, anchorY: anchor.y, x: anchor.x + (offset?.dx ?? 0), y: anchor.y + (offset?.dy ?? 0), displaced: offset !== undefined };
    },
    [map],
  );

  /** Read the plot's scales and the tray rows' mark cells from the DOM, relative to the layer. Sound lens only. */
  const measureSound = useCallback(() => {
    const layer = layerRef.current;
    const stage = layer?.closest('[data-atlas-stage]');
    const plot = stage?.querySelector<HTMLElement>('[data-plot-area]');
    if (layer == null || stage == null || plot == null) {
      soundGeometry.current = { fit: null, origin: { x: 0, y: 0 }, width: 0, tray: new Map(), trayView: null };
      return;
    }
    const layerRect = layer.getBoundingClientRect();
    const plotRect = plot.getBoundingClientRect();
    const tray = new Map<string, { x: number; y: number }>();
    for (const cell of stage.querySelectorAll<HTMLElement>('[data-tray-mark]')) {
      const rect = cell.getBoundingClientRect();
      tray.set(cell.dataset.trayMark ?? '', { x: rect.left + rect.width / 2 - layerRect.left, y: rect.top + rect.height / 2 - layerRect.top });
    }
    const trayRect = stage.querySelector('[data-tray]')?.getBoundingClientRect();
    soundGeometry.current = {
      fit: fitProjection(domainSites, { width: plotRect.width, height: plotRect.height }),
      origin: { x: plotRect.left - layerRect.left, y: plotRect.top - layerRect.top },
      width: plotRect.width,
      tray,
      trayView: trayRect === undefined ? null : { top: trayRect.top - layerRect.top, bottom: trayRect.bottom - layerRect.top },
    };
  }, [domainSites]);

  /** Write every button's transform, and every leader line and cross, from the camera now. Never React state. */
  const place = useCallback(() => {
    for (const entry of entries) {
      const element = elements.current.get(entry.key);
      if (element === undefined) continue;
      const { anchorX, anchorY, x, y, displaced } = positionOf(entry);
      // The button's centre is the mark's drawn position.
      element.style.transform = `translate3d(${x - entry.half}px, ${y - entry.half}px, 0)`;
      // A tray mark floats over the tray, so the tray's own overflow does not cut it: cut it here, once it has landed.
      const view = entry.floating && entry.kind === 'site' && positionLens.current === 'sound' ? soundGeometry.current.trayView : null;
      const gliding = layerRef.current?.hasAttribute('data-morphing') === true;
      const above = view === null || gliding ? 0 : Math.max(0, view.top - (y - entry.half));
      const below = view === null || gliding ? 0 : Math.max(0, y + entry.half - view.bottom);
      element.style.clipPath = above > 0 || below > 0 ? `inset(${above}px 0 ${below}px 0)` : '';
      if (entry.kind === 'site' && positionLens.current === 'sound') {
        const { origin, width } = soundGeometry.current;
        element.dataset.labelSide = x > origin.x + width - LABEL_ROOM_PX ? 'left' : 'right';
      }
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
    if (positionLens.current === 'sound') measureSound();
    for (const [kind, spacing] of [
      ['hexagon', MARK_SPACING.hexagon],
      ['site', coarse ? MARK_SPACING.coarse : MARK_SPACING.fine],
    ] as const) {
      // Sound space is never dodged: marks may overlap, and the table lists every site.
      if (kind === 'site' && positionLens.current === 'sound') continue;
      const points = entries.filter((entry) => entry.kind === kind).map((entry) => {
        const { x, y } = map.project([entry.lng, entry.lat]);
        return { id: entry.key, x, y };
      });
      for (const item of resolveOffsets(points, spacing)) {
        if (item.displaced) next.set(item.id, { dx: item.x - item.anchorX, dy: item.y - item.anchorY });
      }
    }
    offsets.current = next;
    // The chip follows its mark to where the new offsets put it.
    setChip((current) => {
      if (current === null) return current;
      const entry = entries.find((candidate) => candidate.key === current.key);
      if (entry === undefined) return null;
      const { x, y } = positionOf(entry);
      return x === current.x && y === current.y ? current : { ...current, x, y };
    });
    const keys = [...next.keys()].sort();
    setDisplacedKeys((previous) => (previous.length === keys.length && previous.every((key, index) => key === keys[index]) ? previous : keys));
    onDisplacedChange?.(keys.length > 0);
    place();
  }, [coarse, entries, map, measureSound, onDisplacedChange, place, positionOf]);

  // The latest `recompute`, for the observers below that outlive a render.
  const recomputeRef = useRef(recompute);
  useLayoutEffect(() => {
    recomputeRef.current = recompute;
  });

  // The morph (D-08). Runs when the lens changes, before the effect below writes the new positions: the layer is
  // marked as morphing so mark transforms transition, a style flush records where every mark is now as the start of
  // that transition, and the positions are switched to the new lens. Under reduced motion the token is 0: nothing
  // is marked and the switch completes in this frame.
  useLayoutEffect(() => {
    if (positionLens.current === lens) return;
    const layer = layerRef.current;
    if (layer === null) return;
    const duration = morphMs(map.getContainer());
    positionLens.current = lens;
    const settle = () => {
      layer.removeAttribute('data-morphing');
      setMorphing(false);
      recomputeRef.current();
    };
    const fadeHexagons = () => setHexShown(lens === 'place');
    if (duration === 0) {
      fadeHexagons();
      settle();
      return;
    }
    layer.setAttribute('data-morphing', '');
    void layer.getBoundingClientRect();
    fadeHexagons();
    const timer = window.setTimeout(settle, duration + 50);
    return () => window.clearTimeout(timer);
  }, [lens, map]);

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
  }, [map, recompute, place, lens]);

  // In the sound lens the plot's size and the tray rows' places come from the page layout: re-read them when it changes.
  useEffect(() => {
    if (!sound) return;
    const stage = layerRef.current?.closest('[data-atlas-stage]');
    if (stage == null) return;
    const remeasure = () => recomputeRef.current();
    const observer = new ResizeObserver(remeasure);
    observer.observe(stage);
    for (const part of stage.querySelectorAll('[data-plot-area], [data-tray]')) observer.observe(part);
    // A scrolled tray moves its rows under the marks that float over them (scroll does not bubble: capture it).
    stage.addEventListener('scroll', remeasure, true);
    return () => {
      observer.disconnect();
      stage.removeEventListener('scroll', remeasure, true);
    };
  }, [sound]);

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

  /** The controls drawn now, at the centre they are drawn at (after overlap offsets), keyed by entry key. */
  const currentPositions = (): Map<string, { x: number; y: number }> =>
    new Map(entries.filter((entry) => !entry.floating).map((entry) => [entry.key, positionOf(entry)]));

  const focusMark = (key: string) => {
    // preventScroll: the map container clips its overlay, and scrolling it would shear the marks off the map.
    elements.current.get(key)?.focus({ preventScroll: true });
  };

  // Crossing the sites level swaps hexagons for site marks, which removes the focused button (Enter on a hexagon does
  // exactly that). Focus then goes to the same place's first site mark, or back to its hexagon, so Escape and the
  // arrows keep working. The camera is already on its way there: this focus does not move it, and after a pointer press
  // it shows no label chip (`showsChipOnFocus`). React sends no blur for a removed element, so `focusedKey` still names
  // it here; a real blur has cleared it.
  useLayoutEffect(() => {
    const key = focusedKey.current;
    if (key === null || elements.current.has(key) || !focusIsLost()) return;
    focusedKey.current = null;
    const id = idOfKey(key);
    const slug = key.startsWith('cluster:') ? id : clusterSlug(all.find((site) => site.site_id === id)?.region ?? '');
    const first = drawnSites.filter((site) => clusterSlug(site.region) === slug).sort(byId)[0];
    holdCamera.current = true;
    focusMark(key.startsWith('cluster:') && first !== undefined ? siteKey(first) : `cluster:${slug}`);
    holdCamera.current = false;
  });

  /** True when the mark's centre is inside the map container (every sound-lens mark is: the plot is inside it). */
  const isOnScreen = (point: { x: number; y: number }): boolean => {
    if (sound) return true;
    const container = map.getContainer();
    return point.x >= 0 && point.y >= 0 && point.x <= container.clientWidth && point.y <= container.clientHeight;
  };

  // Roving tabindex: the selected mark, else the first by id, is the one tab stop of the group; the mark the
  // keyboard moved to holds it until the selection changes.
  const selectionToken = clusterId ?? selectedId;
  const entryKeys = entries.filter((entry) => !entry.floating).map((entry) => entry.key);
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
    lastPointerType.current = 'keyboard';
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

  /** The mark a pointer event means: the nearest centre within the hit radius (E-1), else the mark under the pointer. */
  const markUnder = (event: { clientX: number; clientY: number; target: EventTarget | null }): string | null => {
    const direct = markKeyOf(event.target);
    const layer = layerRef.current;
    if (direct === null || layer === null) return direct;
    const rect = layer.getBoundingClientRect();
    const point = { x: event.clientX - rect.left, y: event.clientY - rect.top };
    return nearestMark(point, currentPositions(), HIT_RADIUS) ?? direct;
  };

  /** Show the chip over a mark, at the centre it is drawn at now. */
  const showChip = (key: string, source: 'hover' | 'focus') => {
    const entry = entries.find((candidate) => candidate.key === key);
    if (entry === undefined) return;
    const { x, y } = positionOf(entry);
    setChip({ key, source, x, y });
  };

  /** Stop a pending chip, and give back the hover this layer set. */
  const clearHover = () => {
    if (hoverTimer.current !== null) {
      window.clearTimeout(hoverTimer.current);
      hoverTimer.current = null;
    }
    if (hoverKey.current !== null) {
      hoverKey.current = null;
      setHovered(null);
    }
    setChip((current) => (current?.source === 'hover' ? null : current));
  };

  /**
   * Hover (A-22): the mark under the pointer becomes the shared hovered id at once, so its table row follows,
   * and its chip shows after a delay. Touch never hovers. The mark is the one with the nearest centre (E-1),
   * the same one a press would choose.
   */
  const onPointerMove = (event: PointerEvent) => {
    if (event.pointerType === 'touch') return;
    const key = markUnder(event);
    if (key === null || key === hoverKey.current) return;
    clearHover();
    hoverKey.current = key;
    setHovered(idOfKey(key));
    hoverTimer.current = window.setTimeout(() => {
      hoverTimer.current = null;
      showChip(key, 'hover');
    }, CHIP_DELAY_MS);
  };
  const onPointerOut = (event: PointerEvent) => {
    // Moving from one mark to the next is the next pointermove's business; leaving the marks ends the hover.
    if (markKeyOf(event.relatedTarget) === null) clearHover();
  };

  /** Where a press began: its drag origin, its input kind, and the mark whose centre is nearest (E-1). */
  const onPressCapture = (event: PointerEvent) => {
    lastPointerType.current = event.pointerType;
    onDown(event);
    pressKey.current = markUnder(event);
  };

  /**
   * A click on a mark selects it, and where hit areas overlap the press goes to the mark whose centre is nearest
   * the pointer (named exemption E-1; the Table and the Inspector lists stay the 44 px path). A keyboard click
   * (Enter, Space) has no pointer behind it and selects the focused mark itself.
   */
  const onLayerClick = (event: MouseEvent) => {
    const press = pressKey.current;
    pressKey.current = null;
    if (endsDrag(event)) return;
    const direct = markKeyOf(event.target);
    if (direct === null) return;
    const key = event.detail === 0 || press === null ? direct : press;
    // Focus stays on the mark that was pressed, or follows the press to the nearer mark; it never goes elsewhere.
    if (key !== direct) focusMark(key);
    if (key.startsWith('site:')) onSelect(idOfKey(key));
    else onSelectCluster(idOfKey(key));
  };

  /** Focus entering a mark makes it the tab stop and shows its chip (not after a touch); one beyond the map's edge is brought into view. */
  const onFocusIn = (event: FocusEvent) => {
    const key = markKeyOf(event.target);
    if (key === null) return;
    focusedKey.current = key;
    setRoving({ key, selection: selectionToken });
    if (showsChipOnFocus(lastPointerType.current, holdCamera.current)) showChip(key, 'focus');
    else setChip((current) => (current?.source === 'focus' ? null : current));
    const entry = entries.find((candidate) => candidate.key === key);
    if (entry === undefined || holdCamera.current || isOnScreen(positionOf(entry))) return;
    useExploreStore.getState().requestCamera({ kind: 'center', center: [entry.lng, entry.lat], zoom: map.getZoom() });
  };

  // The label chip: for the mark that has hover or focus, hidden while the camera moves.
  const chipEntry = chip === null ? undefined : entries.find((entry) => entry.key === chip.key);
  const chipSite = chipEntry?.kind === 'site' ? drawnSites.find((site) => siteKey(site) === chipEntry.key) : undefined;
  const chipCluster = chipEntry?.kind === 'hexagon' ? clusters.find((cluster) => clusterKey(cluster) === chipEntry.key) : undefined;
  const chipLabel =
    chipSite !== undefined ? chipText(chipSite) : chipCluster !== undefined ? clusterChipText(chipCluster, chipCluster.sites.length) : '';

  return createPortal(
    <div
      ref={layerRef}
      data-mark-layer=""
      data-level={sound ? 'sound' : level}
      role="group"
      aria-label={sound ? SOUND_GROUP_LABEL : markGroupLabel(level)}
      onKeyDown={onKeyDown}
      onFocus={onFocusIn}
      onBlur={() => {
        focusedKey.current = null;
        setChip((current) => (current?.source === 'focus' ? null : current));
      }}
      onPointerDownCapture={onPressCapture}
      onPointerMove={onPointerMove}
      onPointerOut={onPointerOut}
      onClick={onLayerClick}
      className="pointer-events-none absolute inset-0"
    >
      {/* Leader lines: under the marks, hidden from assistive technology (each mark's name says everything). */}
      <svg
        aria-hidden="true"
        focusable="false"
        className="pointer-events-none absolute left-0 top-0 h-full w-full overflow-visible [[data-morphing]_&]:invisible"
      >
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
      {showHexes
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
                data-floating={entry.floating ? '' : undefined}
                aria-pressed={cluster.slug === clusterId}
                aria-label={clusterLabel(cluster, counts)}
                aria-hidden={entry.floating ? true : undefined}
                tabIndex={entry.floating ? -1 : entry.key === tabStopKey ? 0 : -1}
                className={clsx(
                  'absolute left-0 top-0 block size-11 cursor-pointer p-0',
                  entry.floating ? 'pointer-events-none' : 'pointer-events-auto after:absolute after:-inset-0.5 after:content-[""]',
                  hexShown ? 'opacity-100' : 'opacity-0',
                  MORPH_OPACITY,
                  cluster.slug === ringedSlug && 'z-10',
                )}
              >
                <HexagonGlyph
                  cluster={cluster}
                  counts={counts}
                  showName={level === 'regions'}
                  ringed={cluster.slug === ringedSlug}
                  hovered={cluster.slug === hoveredId}
                />
              </button>
            );
          })
        : null}
      {drawnSites.map((site) => {
        const selected = site.site_id === selectedId;
        const entry = entries.find((candidate) => candidate.key === siteKey(site))!;
        // A floating mark (a location-only site in the sound lens) is not a control: its tray row is.
        const floating = entry.floating;
        // A selected cluster rings its member marks in the sound lens (2 px ink at 28 px); other marks are unchanged.
        const clusterMember = sound && !floating && clusterId !== null && clusterSlug(site.region) === clusterId;
        return (
          <button
            key={site.site_id}
            ref={register(entry)}
            type="button"
            data-mark=""
            data-site-id={site.site_id}
            data-location-only={site.reference_role === 'location_only' ? '' : undefined}
            data-floating={floating ? '' : undefined}
            aria-pressed={selected}
            aria-label={markLabel(site)}
            aria-hidden={floating ? true : undefined}
            tabIndex={floating ? -1 : entry.key === tabStopKey ? 0 : -1}
            className={clsx(
              'absolute left-0 top-0 flex size-6 cursor-pointer items-center justify-center p-0',
              // The 44 px hit area is a circle (radius 22) so that, at the 24 px minimum spacing, no neighbour's
              // hit area reaches this mark's centre: every centre is hit by its own mark only (named exemption E-1).
              floating ? 'pointer-events-none' : 'pointer-events-auto after:absolute after:-inset-2.5 after:rounded-full after:content-[""]',
              MORPH_TRANSFORM,
              selected && 'z-10',
            )}
          >
            {site.site_id === hoveredId ? (
              // Hover (06-07, A-22): a 2 px ink ring at 32 px, linked to the row of the same site. Focus uses the outline instead.
              <span
                aria-hidden="true"
                data-hover-ring=""
                className="pointer-events-none absolute left-1/2 top-1/2 size-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink"
              />
            ) : null}
            {clusterMember ? (
              <span
                aria-hidden="true"
                data-cluster-ring=""
                className="pointer-events-none absolute left-1/2 top-1/2 size-7 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-ink"
              />
            ) : null}
            <MarkGlyph site={site} size={selected || coarse ? 24 : 20} />
            {selected && (!floating || morphing) ? (
              // The accent ring is a child of the mark, so it travels with it through the glide. A floating mark keeps
              // it only while it glides: once it is in the tray, the selected row carries the selection.
              <span
                aria-hidden="true"
                data-selected-ring=""
                className="pointer-events-none absolute left-1/2 top-1/2 size-11 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-accent"
              />
            ) : null}
            {selected && sound && !floating ? (
              // The selected site's id beside its mark (the plot has no other labels).
              <span
                aria-hidden="true"
                data-selected-id=""
                className="text-small font-data text-ink bg-ground pointer-events-none absolute left-full top-1/2 ms-3 -translate-y-1/2 px-1 whitespace-nowrap [[data-label-side=left]_&]:right-full [[data-label-side=left]_&]:left-auto [[data-label-side=left]_&]:me-3 [[data-label-side=left]_&]:ms-0"
              >
                {site.site_id}
              </span>
            ) : null}
          </button>
        );
      })}
      <LabelChip
        text={chipLabel}
        x={chip?.x ?? 0}
        y={chip?.y ?? 0}
        clearance={chipEntry?.half ?? 0}
        visible={chipLabel !== '' && !moving}
        status={chipSite?.status}
      />
    </div>,
    map.getCanvasContainer(),
  );
}
