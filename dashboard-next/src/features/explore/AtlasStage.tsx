'use client';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AttributionControl, Map } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import { useReferenceSites, type ContractSite } from '@/features/contract';
import { OSM_TILE_URL, WORLD_MAP_STYLE, detectWebGL2Support, isFatalMapError, mapLib } from '@/features/map';
import { reportClientError } from '@/features/monitoring';
import { EmptyState, findSurfaceRoot } from '@/features/ui';
import { useLens } from './AtlasHeader';
import { OFFSET_CAPTION, PLACE_ANNOUNCEMENT, TILES_FAILED, projectionFacts, soundAnnouncement } from './atlas-copy';
import { deriveClusters } from './derive';
import { CLUSTER_FIT_MAX_ZOOM, CLUSTER_MAX_ZOOM, FIT_PADDING, SITE_FLY_ZOOM, parseDurationMs } from './geometry';
import { MarkLayer, morphMs, type MarkHost } from './MarkLayer';
import { SoundPlot, SoundPlotBoundary } from './SoundPlot';
import { useExploreStore, type SequencedCameraRequest } from './store';
import { MAX_ZOOM, MIN_ZOOM, cameraDiffers, roundCamera, useCamera, useExploreActions, type Camera } from './url-state';

/**
 * AtlasStage (06-01, UI-SPEC "Atlas: place lens"): the MapLibre basemap and camera, and nothing else.
 * The marks are real buttons in MarkLayer, portalled into the map's canvas container; MapLibre never
 * draws them. MapLibre's own keyboard handler is off (the arrow keys belong to the marks), rotation and
 * pitch are off, and the attribution is the explicit non-compact control (the OSM licence, 03-09).
 *
 * The camera and the URL (06-03, RESEARCH Pattern 8):
 * - the first render builds the view from the URL (`lat`, `lng`, `z`), else centres on the selected site
 *   at zoom 7, else fits every site, so there is no flash of a default camera;
 * - the URL is written once per gesture, on `moveend`, rounded, with history replace. It is never
 *   written inside `move` (Safari rate-limits history calls, Pitfall 15), never before the map has
 *   loaded (the initial fit is not a user move, so a bare /explore/ stays a bare URL), and never for
 *   a move this component made itself from the URL;
 * - a URL camera that differs from the last camera this component knew (a Back or Forward, or a
 *   pasted URL) is applied with `jumpTo` under a flag, so it cannot write itself back.
 */

export interface AtlasStageProps {
  /** The sites that pass the filters (06-04): the marks drawn, and the camera's fit. */
  sites: readonly ContractSite[];
  selectedId: string | null;
  /** The selected cluster slug (the URL's `cluster`), or null. */
  clusterId?: string | null;
  /**
   * The selected site when the filters hide it. It stays drawn, with its ring, but is not part of
   * `sites` (so it is in no count). Undefined when the selection is shown or absent.
   */
  hiddenSelected?: ContractSite;
  onSelect: (id: string) => void;
  /** Called when a hexagon is chosen; the Atlas also fits the cluster's bounds. */
  onSelectCluster?: (slug: string) => void;
  onClear: () => void;
  /** The "Clear filters" action of the empty state shown when `sites` is empty. */
  onClearFilters?: () => void;
}

type InitialView =
  | { longitude: number; latitude: number; zoom: number }
  | { bounds: [[number, number], [number, number]]; fitBoundsOptions: { padding: number; maxZoom: number } };

function boundsOf(sites: readonly ContractSite[]): [[number, number], [number, number]] {
  const lngs = sites.map((site) => site.longitude);
  const lats = sites.map((site) => site.latitude);
  return [
    [Math.min(...lngs), Math.min(...lats)],
    [Math.max(...lngs), Math.max(...lats)],
  ];
}

function initialViewOf(sites: readonly ContractSite[], camera: Camera | null, selected: ContractSite | undefined): InitialView {
  if (camera !== null) return { longitude: camera.lng, latitude: camera.lat, zoom: camera.z };
  if (selected !== undefined) return { longitude: selected.longitude, latitude: selected.latitude, zoom: SITE_FLY_ZOOM };
  if (sites.length === 0) return { longitude: 0, latitude: 20, zoom: 1 };
  // One site has no extent to fit: without this the map would open at its maximum zoom (UI-SPEC "One site matches").
  const [only] = sites;
  if (sites.length === 1 && only !== undefined) return { longitude: only.longitude, latitude: only.latitude, zoom: SITE_FLY_ZOOM };
  return { bounds: boundsOf(sites), fitBoundsOptions: { padding: FIT_PADDING, maxZoom: CLUSTER_FIT_MAX_ZOOM } };
}

/**
 * A stand-in for the map where the browser cannot draw one (WR-03). The sound lens is SVG and buttons placed from the
 * projection, so its marks need an element to live in and nothing else: no camera, no hexagons, no projection.
 */
function plotOnlyHost(element: HTMLElement): MarkHost {
  const canvas = document.createElement('canvas');
  const nothing = () => ({ unsubscribe: () => undefined });
  return {
    getZoom: () => CLUSTER_MAX_ZOOM,
    on: nothing,
    off: nothing,
    getCanvas: () => canvas,
    project: () => ({ x: 0, y: 0 }),
    getContainer: () => element,
    getCanvasContainer: () => element,
  } as unknown as MarkHost;
}

/** The parts of a MapLibre error event this component reads. */
interface MapErrorLike {
  error?: unknown;
  target?: unknown;
  sourceId?: string;
  tile?: unknown;
}

/** The id of the raster source in WORLD_MAP_STYLE (features/map/style.ts), and the start of its tile URLs. */
const BASEMAP_SOURCE_ID = 'osm';
const OSM_TILE_HOST = OSM_TILE_URL.slice(0, OSM_TILE_URL.indexOf('{'));

/** True for an error from the basemap raster source: it names the source, carries a tile, or names the tile host. */
function isBasemapTileError(event: MapErrorLike): boolean {
  if (event.sourceId === BASEMAP_SOURCE_ID || event.tile !== undefined) return true;
  const url = (event.error as { url?: unknown } | null | undefined)?.url;
  return typeof url === 'string' && url.startsWith(OSM_TILE_HOST);
}

/**
 * The duration (ms) of a camera move: `--duration-atlas-fly` read from the instrument surface root, so the
 * reduced-motion overrides in tokens.css reach it. 0, absent or unreadable means jump, never animate.
 */
function flyMs(map: MapLibreMap): number {
  const surface = findSurfaceRoot(map.getContainer());
  if (surface === null) return 0;
  return parseDurationMs(getComputedStyle(surface).getPropertyValue('--duration-atlas-fly'));
}

/** Margin (px) kept between a selected mark and the edge of the part of the map that is in view. */
const VISIBLE_EDGE_PX = 44;

/**
 * How many pixels, at the bottom of the map, the Inspector sheet covers (06-13). The sheet is a bottom panel below
 * 1024 px; at its Half snap (50dvh) it covers the lower half of the map, so a camera move that brings a selection into
 * view aims at the part above it. Zero without a sheet (the docked layout), at Peek (a 56 px strip) and at Full (a
 * modal over the whole map). It is computed from the snap, not measured: the sheet is still rising when the move starts.
 * Capped, so a very short map keeps some room above the sheet.
 */
function sheetInsetPx(map: MapLibreMap): number {
  if (document.querySelector('[data-inspector-sheet]') === null) return 0;
  if (useExploreStore.getState().sheetSnap !== 'half') return 0;
  return Math.min(Math.round(window.innerHeight * 0.5), Math.round(map.getContainer().clientHeight * 0.6));
}

/**
 * Apply a camera request from a control (the header, the rail, a hexagon). Each is an animated move over
 * the fly token, or an instant one when the token computes to 0. These moves are not marked as URL-driven:
 * the resulting `moveend` writes the new camera to the URL like any gesture, so a copied link keeps it.
 *
 * While the Inspector sheet is at Half, fits and centred moves aim at the part of the map above it (bottom padding for
 * a fit, a half-sheet offset for a centre). Both are one-time, so nothing persists once the sheet goes down.
 */
function applyCameraRequest(map: MapLibreMap, request: SequencedCameraRequest): void {
  const duration = flyMs(map);
  const inset = sheetInsetPx(map);
  if (request.kind === 'fit-bounds') {
    const pad = request.padding ?? FIT_PADDING;
    // fitBounds with duration 0 is an instant fit.
    map.fitBounds(request.bounds, {
      padding: inset === 0 ? pad : { top: pad, left: pad, right: pad, bottom: pad + inset },
      maxZoom: request.maxZoom ?? MAX_ZOOM,
      duration,
    });
    return;
  }
  if (request.kind === 'center') {
    if (duration === 0 && inset === 0) map.jumpTo({ center: request.center, zoom: request.zoom });
    else map.easeTo({ center: request.center, zoom: request.zoom, duration, offset: [0, -inset / 2] });
    return;
  }
  // zoom-by: from the live camera (the URL camera is absent until the first moveend), clamped.
  const zoom = Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, map.getZoom() + request.delta));
  if (duration === 0) map.jumpTo({ zoom });
  else map.easeTo({ zoom, duration });
}

export function AtlasStage({
  sites,
  selectedId,
  clusterId = null,
  hiddenSelected,
  onSelect,
  onSelectCluster,
  onClear,
  onClearFilters,
}: AtlasStageProps) {
  const { camera, writeCamera } = useCamera();
  const { setView } = useExploreActions();
  const showTable = useCallback(() => setView('table'), [setView]);
  // True once the plot threw while rendering: the sound lens then shows its error state and draws no marks.
  const [plotFailed, setPlotFailed] = useState(false);
  const lens = useLens();
  const sound = lens === 'sound';
  // The projection's domain is every contract site and the caveats come from the manifest, never the filtered set.
  const contract = useReferenceSites();
  const allSites = contract.data ?? sites;
  const soundReady = projectionFacts(contract.manifest) !== null;
  const stageRef = useRef<HTMLDivElement>(null);
  // The plot stays mounted while it fades out on the way back to the map.
  const [plotMounted, setPlotMounted] = useState(sound);
  const [seenLens, setSeenLens] = useState(lens);
  if (seenLens !== lens) {
    setSeenLens(lens);
    if (sound) setPlotMounted(true);
  }
  const soundRef = useRef(sound);
  const requestCamera = useExploreStore((state) => state.requestCamera);
  const sheetSnap = useExploreStore((state) => state.sheetSnap);
  const cameraRequest = useExploreStore((state) => state.cameraRequest);
  // A request already in the store when this component mounts is history, not a command.
  const [startSeq] = useState(() => useExploreStore.getState().cameraRequest?.seq ?? 0);
  const handledSeq = useRef(startSeq);
  // Lazy initialisers: the camera and the WebGL probe run once per mount.
  const [initialView] = useState<InitialView>(() =>
    initialViewOf(sites, camera, sites.find((site) => site.site_id === selectedId)),
  );
  const [webgl2] = useState(() => detectWebGL2Support());
  const [failed, setFailed] = useState(false);
  const [map, setMap] = useState<MapLibreMap | null>(null);
  // True while some mark is spread away from its true position (MarkLayer reports it): the caption shows then.
  const [displaced, setDisplaced] = useState(false);
  // True from a basemap tile that failed (not fatal) until a later one loads: the marks stay, and a line says so.
  const [tilesFailed, setTilesFailed] = useState(false);
  // The last camera this component knew the map to be at (written to the URL, or applied from it).
  const lastCamera = useRef<Camera | null>(camera);
  // True while this component moves the map from the URL, so the resulting moveend is not written back.
  const applyingUrl = useRef(false);
  // The first moveend that counts is after the map has loaded: the construction-time fit is not a user move.
  const loaded = useRef(false);
  // The lens as the camera callbacks see it (they outlive a render).
  useEffect(() => {
    soundRef.current = sound;
  }, [sound]);

  // After a lens switch (never on first render, and not when the filters change) say which layout is showing.
  const announce = useExploreStore((state) => state.announce);
  const announcedLens = useRef(lens);
  useEffect(() => {
    if (announcedLens.current === lens) return;
    announcedLens.current = lens;
    if (lens === 'place') {
      announce(PLACE_ANNOUNCEMENT);
      return;
    }
    const placed = sites.filter((site) => site.projection !== null).length;
    announce(soundAnnouncement(placed, sites.length - placed));
  }, [lens, sites, announce]);

  // The plot is unmounted once its fade out has run (at once when the morph token is 0, under reduced motion).
  useEffect(() => {
    if (sound || !plotMounted) return;
    const stage = stageRef.current;
    const duration = stage === null ? 0 : morphMs(stage);
    const unmount = () => setPlotMounted(false);
    if (duration === 0) {
      unmount();
      return;
    }
    const timer = window.setTimeout(unmount, duration + 50);
    return () => window.clearTimeout(timer);
  }, [sound, plotMounted]);

  // The sound lens hides the basemap and freezes the camera (A-11: a fixed frame, no pan or zoom). The canvas and the
  // attribution fade on the morph token, which computes to 0 under reduced motion; the first run applies the lens
  // with no transition (a page opened on `?lens=sound` has nothing to morph from). The camera is never moved here,
  // so returning to the map is at the URL's lat, lng and z.
  const lensApplied = useRef(false);
  useEffect(() => {
    if (map === null) return;
    const instant = !lensApplied.current;
    lensApplied.current = true;
    const canvas = map.getCanvas();
    canvas.style.transition = instant ? 'none' : 'opacity var(--duration-atlas-morph) var(--ease)';
    canvas.style.opacity = sound ? '0' : '';
    const controls = map.getContainer().querySelector<HTMLElement>('.maplibregl-control-container');
    if (controls !== null) {
      controls.style.transition = instant
        ? 'none'
        : sound
          ? 'opacity var(--duration-atlas-morph) var(--ease), visibility 0s linear var(--duration-atlas-morph)'
          : 'opacity var(--duration-atlas-morph) var(--ease), visibility 0s';
      controls.style.opacity = sound ? '0' : '';
      controls.style.visibility = sound ? 'hidden' : '';
    }
    for (const handler of [map.dragPan, map.scrollZoom, map.doubleClickZoom, map.touchZoomRotate, map.boxZoom]) {
      if (sound) handler.disable();
      else handler.enable();
    }
  }, [map, sound]);

  // URL -> map: a Back, a Forward or a pasted URL changed the camera. Skipped mid-gesture.
  const lat = camera?.lat;
  const lng = camera?.lng;
  const zoom = camera?.z;
  useEffect(() => {
    if (map === null || !loaded.current || map.isMoving()) return;
    const known = lastCamera.current;
    if (lat === undefined || lng === undefined || zoom === undefined) {
      // The entry has no camera (the default one): fit every site again, once, if the map had been moved.
      if (known === null || sites.length === 0) return;
      applyingUrl.current = true;
      try {
        const [only] = sites;
        if (sites.length === 1 && only !== undefined) map.jumpTo({ center: [only.longitude, only.latitude], zoom: SITE_FLY_ZOOM });
        else map.fitBounds(boundsOf(sites), { padding: FIT_PADDING, maxZoom: CLUSTER_FIT_MAX_ZOOM, duration: 0 });
      } finally {
        applyingUrl.current = false;
      }
      lastCamera.current = null;
      return;
    }
    const target: Camera = { lat, lng, z: zoom };
    if (known !== null && !cameraDiffers(known, target)) return;
    applyingUrl.current = true;
    try {
      map.jumpTo({ center: [target.lng, target.lat], zoom: target.z });
    } finally {
      applyingUrl.current = false;
    }
    lastCamera.current = target;
  }, [map, lat, lng, zoom, sites]);

  // Controls -> map: the latest camera request, once per `seq`. Held until the map has loaded.
  useEffect(() => {
    if (map === null || cameraRequest === null || cameraRequest.seq <= handledSeq.current) return;
    handledSeq.current = cameraRequest.seq;
    // The sound lens has a fixed frame: a request made there is consumed, not applied.
    if (sound) return;
    applyCameraRequest(map, cameraRequest);
  }, [map, cameraRequest, sound]);

  // A hexagon selects its cluster and fits the cluster's bounds (capped, so sites separate but the basemap stays).
  const handleSelectCluster = useCallback(
    (slug: string) => {
      onSelectCluster?.(slug);
      const cluster = deriveClusters(sites).find((candidate) => candidate.slug === slug);
      if (cluster === undefined) return;
      requestCamera({ kind: 'fit-bounds', bounds: cluster.bounds, padding: FIT_PADDING, maxZoom: CLUSTER_FIT_MAX_ZOOM });
    },
    [onSelectCluster, requestCamera, sites],
  );

  // map -> URL: once per gesture.
  const onMoveEnd = useCallback(
    (event: { target: MapLibreMap }) => {
      // The sound lens never moves the camera, and what the map does there is not the visitor's view of the map.
      if (!loaded.current || applyingUrl.current || soundRef.current) return;
      const center = event.target.getCenter();
      const next = roundCamera({ lat: center.lat, lng: center.lng, z: event.target.getZoom() });
      const known = lastCamera.current;
      if (known !== null && !cameraDiffers(known, next)) return;
      lastCamera.current = next;
      writeCamera(next);
    },
    [writeCamera],
  );

  // A site selected by any surface while the zoom is below the sites level flies to the site zoom, centred on it,
  // so the individual mark is visible. Only a selection that arrives on its own counts: a Back or Forward that
  // also changes the URL camera follows that entry's camera instead, and the first render is a restore, not a
  // selection.
  const previousSelected = useRef(selectedId);
  const previousCamera = useRef({ lat, lng, zoom });
  useEffect(() => {
    const before = previousSelected.current;
    const cameraBefore = previousCamera.current;
    previousSelected.current = selectedId;
    previousCamera.current = { lat, lng, zoom };
    const cameraChanged = cameraBefore.lat !== lat || cameraBefore.lng !== lng || cameraBefore.zoom !== zoom;
    if (map === null || selectedId === null || selectedId === before || cameraChanged || sound) return;
    const site = [...sites, ...(hiddenSelected === undefined ? [] : [hiddenSelected])].find((candidate) => candidate.site_id === selectedId);
    if (site === undefined || map.getZoom() >= CLUSTER_MAX_ZOOM) return;
    requestCamera({ kind: 'center', center: [site.longitude, site.latitude], zoom: SITE_FLY_ZOOM });
  }, [map, selectedId, lat, lng, zoom, sites, hiddenSelected, requestCamera, sound]);

  // Below 1024 px a Half-height Inspector sheet covers the lower half of the map. When it is up and the selected site's mark
  // would sit under it (or off the map), the selection is brought into the part above it. Below the sites level the
  // selection fly above already centres the site in that part. Runs when the selection or the snap changes, not on a
  // new filtered set, so a visitor's own pan is not undone.
  const latest = useRef({ sites, hiddenSelected });
  useEffect(() => {
    latest.current = { sites, hiddenSelected };
  });
  useEffect(() => {
    if (map === null || selectedId === null || sound || sheetSnap !== 'half') return;
    if (map.getZoom() < CLUSTER_MAX_ZOOM || sheetInsetPx(map) === 0) return;
    const { sites: current, hiddenSelected: hidden } = latest.current;
    const site = [...current, ...(hidden === undefined ? [] : [hidden])].find((candidate) => candidate.site_id === selectedId);
    if (site === undefined) return;
    const { clientWidth, clientHeight } = map.getContainer();
    const point = map.project([site.longitude, site.latitude]);
    const inView =
      point.x >= VISIBLE_EDGE_PX &&
      point.x <= clientWidth - VISIBLE_EDGE_PX &&
      point.y >= VISIBLE_EDGE_PX &&
      point.y <= clientHeight - sheetInsetPx(map) - VISIBLE_EDGE_PX;
    if (!inView) requestCamera({ kind: 'center', center: [site.longitude, site.latitude], zoom: map.getZoom() });
  }, [map, selectedId, sheetSnap, sound, requestCamera]);

  const onError = useCallback((event: MapErrorLike) => {
    reportClientError((event.error as Error | undefined) ?? new Error('Map error'), { source: 'error-boundary' });
    if (isFatalMapError(event)) setFailed(true);
    // A tile that cannot be fetched is not fatal: the marks stay drawn on the ground colour and one line says so.
    else if (isBasemapTileError(event)) setTilesFailed(true);
  }, []);

  // A basemap tile that loads after a failure means the tiles are back: one lost tile must not leave the line up.
  const onSourceData = useCallback((event: { sourceId?: string; tile?: unknown }) => {
    if (event.sourceId === BASEMAP_SOURCE_ID && event.tile !== undefined) setTilesFailed(false);
  }, []);

  const mapUnavailable = !webgl2 || failed;
  const [plotHost, setPlotHost] = useState<MarkHost | null>(null);
  const plotHostRef = useCallback((element: HTMLDivElement | null) => setPlotHost(element === null ? null : plotOnlyHost(element)), []);
  const markHost = mapUnavailable ? plotHost : map;

  if (mapUnavailable && !sound) {
    // The Table view is the complete alternative (UI-SPEC "Place-lens states", "WebGL unavailable"); the sound lens
    // below still works, without the map.
    return (
      <div role="status" data-map-unavailable="" className="flex h-full items-center justify-center p-6">
        <EmptyState
          className="bg-ground max-w-sm"
          title="This browser cannot draw the map."
          body="The table has the same sites."
          action={{ label: 'Show table', onPress: showTable }}
        />
      </div>
    );
  }

  return (
    <div ref={stageRef} data-atlas-stage="" data-lens={lens} className="relative h-full w-full">
      {mapUnavailable ? (
        <div ref={plotHostRef} data-plot-host="" className="pointer-events-none absolute inset-0 z-10" />
      ) : (
      <Map
        mapLib={mapLib}
        mapStyle={WORLD_MAP_STYLE}
        initialViewState={initialView}
        // Over the plot (z-0) so the marks sit above its zero lines; in the sound lens the map takes no pointer input
        // (the plot's tray rows are under it) and only the marks, which opt back in, do.
        style={{ width: '100%', height: '100%', zIndex: 10, pointerEvents: sound ? 'none' : 'auto' }}
        keyboard={false}
        dragRotate={false}
        touchPitch={false}
        attributionControl={false}
        maxZoom={MAX_ZOOM}
        onError={onError}
        onSourceData={onSourceData}
        onMoveEnd={onMoveEnd}
        onLoad={(event) => {
          loaded.current = true;
          // Test-only hook, set only by playwright.config.ts (never by Vercel): lets the e2e specs drive the camera.
          if (process.env.NEXT_PUBLIC_E2E_HOOKS === '1') {
            (window as unknown as { __exploreMap?: unknown }).__exploreMap = event.target;
          }
          setMap(event.target as unknown as MapLibreMap);
        }}
        onClick={(event) => {
          // A click on a mark also reaches the map; only a click on empty map clears the selection.
          const target = event.originalEvent.target;
          if (target instanceof Element && target.closest('[data-mark]') !== null) return;
          onClear();
        }}
      >
        <AttributionControl compact={false} position="bottom-right" />
      </Map>
      )}
      {markHost !== null && (!sound || (soundReady && !plotFailed)) ? (
        <MarkLayer
          map={markHost}
          sites={sites}
          hiddenSelected={hiddenSelected}
          selectedId={selectedId}
          clusterId={clusterId}
          onSelect={onSelect}
          onSelectCluster={handleSelectCluster}
          onDisplacedChange={setDisplaced}
          lens={lens}
          domainSites={allSites}
        />
      ) : null}
      {plotMounted ? (
        <SoundPlotBoundary onFailed={() => setPlotFailed(true)} onShowTable={showTable}>
          <SoundPlot
            active={sound}
            loading={markHost === null}
            allSites={allSites}
            sites={sites}
            selectedId={selectedId}
            onSelect={onSelect}
            manifest={contract.manifest}
            onClear={onClear}
            onClearFilters={onClearFilters}
            onShowTable={showTable}
          />
        </SoundPlotBoundary>
      ) : null}
      {tilesFailed && !sound && !mapUnavailable ? (
        // One line under the header: the marks are still drawn, on the ground colour.
        <p
          role="status"
          data-tiles-failed=""
          className="text-small text-muted bg-ground border-rule pointer-events-none absolute inset-x-0 top-0 z-20 border-b px-3 py-1"
        >
          {TILES_FAILED}
        </p>
      ) : null}
      {displaced && !sound ? (
        // The map footer line: absent unless something is displaced. Bottom-left; the attribution is bottom-right. It
        // takes the room beside the attribution, so on a desktop map it is one line, lower than a fitted mark (48 px).
        <p
          data-offset-caption=""
          className="text-small text-muted bg-ground pointer-events-none absolute bottom-0 left-0 z-20 max-w-[max(60%,calc(100%-12rem))] px-3 py-1"
        >
          {OFFSET_CAPTION}
        </p>
      ) : null}
      {sites.length === 0 && onClearFilters !== undefined && !plotMounted ? (
        // Filters that match nothing: the basemap stays; the message sits over it, centred.
        <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center p-5">
          <EmptyState
            className="bg-ground pointer-events-auto max-w-sm"
            title="No sites match."
            body="Clear the filters to see all sites."
            action={{ label: 'Clear filters', onPress: onClearFilters }}
          />
        </div>
      ) : null}
    </div>
  );
}
