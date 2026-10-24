'use client';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AttributionControl, Map } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ContractSite } from '@/features/contract';
import { WORLD_MAP_STYLE, detectWebGL2Support, isFatalMapError, mapLib } from '@/features/map';
import { reportClientError } from '@/features/monitoring';
import { EmptyState, findSurfaceRoot } from '@/features/ui';
import { OFFSET_CAPTION } from './atlas-copy';
import { deriveClusters } from './derive';
import { CLUSTER_FIT_MAX_ZOOM, FIT_PADDING, SITE_FLY_ZOOM } from './geometry';
import { MarkLayer } from './MarkLayer';
import { useExploreStore, type SequencedCameraRequest } from './store';
import { MAX_ZOOM, MIN_ZOOM, cameraDiffers, roundCamera, useCamera, type Camera } from './url-state';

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
  | { bounds: [[number, number], [number, number]]; fitBoundsOptions: { padding: number } };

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
  return { bounds: boundsOf(sites), fitBoundsOptions: { padding: FIT_PADDING } };
}

/**
 * The duration (ms) of a camera move: `--duration-atlas-fly` read from the instrument surface root, so the
 * reduced-motion overrides in tokens.css reach it. 0, absent or unreadable means jump, never animate.
 */
function flyMs(map: MapLibreMap): number {
  const surface = findSurfaceRoot(map.getContainer());
  if (surface === null) return 0;
  const value = Number.parseFloat(getComputedStyle(surface).getPropertyValue('--duration-atlas-fly'));
  return Number.isFinite(value) && value > 0 ? value : 0;
}

/**
 * Apply a camera request from a control (the header, the rail, a hexagon). Each is an animated move over
 * the fly token, or an instant one when the token computes to 0. These moves are not marked as URL-driven:
 * the resulting `moveend` writes the new camera to the URL like any gesture, so a copied link keeps it.
 */
function applyCameraRequest(map: MapLibreMap, request: SequencedCameraRequest): void {
  const duration = flyMs(map);
  if (request.kind === 'fit-bounds') {
    // fitBounds with duration 0 is an instant fit.
    map.fitBounds(request.bounds, { padding: request.padding ?? FIT_PADDING, maxZoom: request.maxZoom ?? MAX_ZOOM, duration });
    return;
  }
  if (request.kind === 'center') {
    if (duration === 0) map.jumpTo({ center: request.center, zoom: request.zoom });
    else map.easeTo({ center: request.center, zoom: request.zoom, duration });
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
  const requestCamera = useExploreStore((state) => state.requestCamera);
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
  // The last camera this component knew the map to be at (written to the URL, or applied from it).
  const lastCamera = useRef<Camera | null>(camera);
  // True while this component moves the map from the URL, so the resulting moveend is not written back.
  const applyingUrl = useRef(false);
  // The first moveend that counts is after the map has loaded: the construction-time fit is not a user move.
  const loaded = useRef(false);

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
        map.fitBounds(boundsOf(sites), { padding: FIT_PADDING, duration: 0 });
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
    applyCameraRequest(map, cameraRequest);
  }, [map, cameraRequest]);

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
      if (!loaded.current || applyingUrl.current) return;
      const center = event.target.getCenter();
      const next = roundCamera({ lat: center.lat, lng: center.lng, z: event.target.getZoom() });
      const known = lastCamera.current;
      if (known !== null && !cameraDiffers(known, next)) return;
      lastCamera.current = next;
      writeCamera(next);
    },
    [writeCamera],
  );

  const onError = useCallback((event: { error?: unknown; target?: unknown }) => {
    reportClientError((event.error as Error | undefined) ?? new Error('Map error'), { source: 'error-boundary' });
    if (isFatalMapError(event)) setFailed(true);
  }, []);

  if (!webgl2 || failed) {
    return (
      <div role="status" className="flex h-full items-center justify-center p-6 text-body text-muted">
        This browser cannot draw the map.
      </div>
    );
  }

  return (
    <div className="relative h-full w-full">
      <Map
        mapLib={mapLib}
        mapStyle={WORLD_MAP_STYLE}
        initialViewState={initialView}
        style={{ width: '100%', height: '100%' }}
        keyboard={false}
        dragRotate={false}
        touchPitch={false}
        attributionControl={false}
        maxZoom={MAX_ZOOM}
        onError={onError}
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
      {map !== null ? (
        <MarkLayer
          map={map}
          sites={sites}
          hiddenSelected={hiddenSelected}
          selectedId={selectedId}
          clusterId={clusterId}
          onSelect={onSelect}
          onSelectCluster={handleSelectCluster}
          onDisplacedChange={setDisplaced}
        />
      ) : null}
      {displaced ? (
        // The map footer line: absent unless something is displaced. Bottom-left; the attribution is bottom-right.
        <p
          data-offset-caption=""
          className="text-small text-muted bg-ground pointer-events-none absolute bottom-0 left-0 max-w-[60%] px-3 py-1"
        >
          {OFFSET_CAPTION}
        </p>
      ) : null}
      {sites.length === 0 && onClearFilters !== undefined ? (
        // Filters that match nothing: the basemap stays; the message sits over it, centred.
        <div className="pointer-events-none absolute inset-0 flex items-center justify-center p-5">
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
