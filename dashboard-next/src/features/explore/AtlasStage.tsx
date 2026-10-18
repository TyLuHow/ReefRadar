'use client';

import type { Map as MapLibreMap } from 'maplibre-gl';
import { useCallback, useState } from 'react';
import { AttributionControl, Map } from 'react-map-gl/maplibre';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { ContractSite } from '@/features/contract';
import { WORLD_MAP_STYLE, detectWebGL2Support, isFatalMapError, mapLib } from '@/features/map';
import { reportClientError } from '@/features/monitoring';
import { MarkLayer } from './MarkLayer';
import { useExploreState } from './url-state';

/**
 * AtlasStage (06-01, UI-SPEC "Atlas: place lens"): the MapLibre basemap and camera, and nothing else.
 * The marks are real buttons in MarkLayer, portalled into the map's canvas container; MapLibre never
 * draws them. MapLibre's own keyboard handler is off (the arrow keys belong to the marks), rotation and
 * pitch are off, and the attribution is the explicit non-compact control (the OSM licence, 03-09).
 *
 * The camera starts from the URL (`lat`, `lng`, `z`, read once on mount) or, without them, fits every
 * site. It is not written back here: plan 06-03 owns the camera-to-URL write.
 */

export interface AtlasStageProps {
  sites: readonly ContractSite[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClear: () => void;
}

type InitialView =
  | { longitude: number; latitude: number; zoom: number }
  | { bounds: [[number, number], [number, number]]; fitBoundsOptions: { padding: number } };

function initialViewOf(
  sites: readonly ContractSite[],
  url: { lat: number | null; lng: number | null; z: number | null },
): InitialView {
  if (url.lat !== null && url.lng !== null && url.z !== null) {
    return { longitude: url.lng, latitude: url.lat, zoom: url.z };
  }
  if (sites.length === 0) return { longitude: 0, latitude: 20, zoom: 1 };
  const lngs = sites.map((site) => site.longitude);
  const lats = sites.map((site) => site.latitude);
  return {
    bounds: [
      [Math.min(...lngs), Math.min(...lats)],
      [Math.max(...lngs), Math.max(...lats)],
    ],
    fitBoundsOptions: { padding: 48 },
  };
}

export function AtlasStage({ sites, selectedId, onSelect, onClear }: AtlasStageProps) {
  const [url] = useExploreState();
  // Lazy initialisers: the camera and the WebGL probe run once per mount.
  const [initialView] = useState<InitialView>(() => initialViewOf(sites, url));
  const [webgl2] = useState(() => detectWebGL2Support());
  const [failed, setFailed] = useState(false);
  const [map, setMap] = useState<MapLibreMap | null>(null);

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
        maxZoom={19}
        onError={onError}
        onLoad={(event) => {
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
      {map !== null ? <MarkLayer map={map} sites={sites} selectedId={selectedId} onSelect={onSelect} /> : null}
    </div>
  );
}
