'use client';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AttributionControl, Map } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ContractSite } from '@/features/contract';
import { WORLD_MAP_STYLE, detectWebGL2Support, isFatalMapError, mapLib } from '@/features/map';
import { reportClientError } from '@/features/monitoring';
import { EmptyState } from '@/features/ui';
import { MarkLayer } from './MarkLayer';
import { MAX_ZOOM, cameraDiffers, roundCamera, useCamera, type Camera } from './url-state';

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
  /**
   * The selected site when the filters hide it. It stays drawn, with its ring, but is not part of
   * `sites` (so it is in no count). Undefined when the selection is shown or absent.
   */
  hiddenSelected?: ContractSite;
  onSelect: (id: string) => void;
  onClear: () => void;
  /** The "Clear filters" action of the empty state shown when `sites` is empty. */
  onClearFilters?: () => void;
}

/** Zoom used to centre on a selected site when the URL carries no camera (UI-SPEC "Restore on load"). */
const SITE_ZOOM = 7;
const FIT_PADDING = 48;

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
  if (selected !== undefined) return { longitude: selected.longitude, latitude: selected.latitude, zoom: SITE_ZOOM };
  if (sites.length === 0) return { longitude: 0, latitude: 20, zoom: 1 };
  return { bounds: boundsOf(sites), fitBoundsOptions: { padding: FIT_PADDING } };
}

export function AtlasStage({ sites, selectedId, hiddenSelected, onSelect, onClear, onClearFilters }: AtlasStageProps) {
  const { camera, writeCamera } = useCamera();
  // The marks drawn: the filtered sites, plus the selected site when the filters hide it.
  const marks = useMemo(() => (hiddenSelected === undefined ? sites : [...sites, hiddenSelected]), [sites, hiddenSelected]);
  // Lazy initialisers: the camera and the WebGL probe run once per mount.
  const [initialView] = useState<InitialView>(() =>
    initialViewOf(sites, camera, sites.find((site) => site.site_id === selectedId)),
  );
  const [webgl2] = useState(() => detectWebGL2Support());
  const [failed, setFailed] = useState(false);
  const [map, setMap] = useState<MapLibreMap | null>(null);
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
      {map !== null ? <MarkLayer map={map} sites={marks} selectedId={selectedId} onSelect={onSelect} /> : null}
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
