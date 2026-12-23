import type { StyleSpecification } from 'maplibre-gl';

/**
 * OpenStreetMap raster base layer for the light maps (WorldMap, later MiniMap).
 *
 * OSM tile usage policy: the standard tile URL only (no subdomains, no rewriting), tiles
 * are requested by the map as it is panned and zoomed (no prefetch, no scripted loading),
 * and the attribution is always visible as text (see AttributionControl compact={false}).
 */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

/** WorldMap attribution (constant HTML, never built from data). */
export const WORLD_MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** MiniMap attribution: the shorter form used today. */
export const MINI_MAP_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>';

/** For the dark pages: the tiles step back, so the markers carry the colour. */
const MUTED_PAINT = { 'raster-saturation': -0.75, 'raster-brightness-max': 0.42, 'raster-contrast': 0.25 };

function osmRasterStyle(attribution: string, muted: boolean): StyleSpecification {
  return {
    version: 8,
    sources: {
      osm: {
        type: 'raster',
        tiles: [OSM_TILE_URL],
        tileSize: 256,
        maxzoom: 19,
        attribution,
      },
    },
    layers: [{ id: 'osm', type: 'raster', source: 'osm', ...(muted ? { paint: MUTED_PAINT } : {}) }],
  };
}

/** The light world map (Explore, whose marks are tuned for it). */
export const WORLD_MAP_STYLE: StyleSpecification = osmRasterStyle(WORLD_MAP_ATTRIBUTION, false);

/** The same map on a dark page (/sites). */
export const WORLD_MAP_STYLE_DARK: StyleSpecification = osmRasterStyle(WORLD_MAP_ATTRIBUTION, true);

export const MINI_MAP_STYLE: StyleSpecification = osmRasterStyle(MINI_MAP_ATTRIBUTION, true);
