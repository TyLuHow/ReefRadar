/**
 * Atlas geometry and thresholds (06-05, UI-SPEC "Semantic zoom" and "Marks"). Pure values and functions,
 * no React and no DOM, so the thresholds are named once and tuned in one place.
 *
 * The zoom numbers are MapLibre's (512 px tiles: the world is 512 x 2^z px wide). The two thresholds are
 * defaults the visual review tunes against the real clusters (UI-SPEC unresolved row "Semantic zoom
 * thresholds"; RESEARCH assumption A2).
 */

/** Below this zoom the Atlas shows region hexagons without place names. */
export const WORLD_MAX_ZOOM = 4;
/** From WORLD_MAX_ZOOM up to this zoom the hexagons carry their place name; from here up individual sites show. */
export const CLUSTER_MAX_ZOOM = 6;
/** Selecting a site while the zoom is below CLUSTER_MAX_ZOOM flies to this zoom, centred on the site. */
export const SITE_FLY_ZOOM = 7;
/** A cluster fit never zooms past this, so the 21 South Sulawesi sites separate without losing the basemap. */
export const CLUSTER_FIT_MAX_ZOOM = 15;
/** Padding (px) of every fit. */
export const FIT_PADDING = 48;

/** Minimum centre spacing (px) of marks after offsets: site marks on fine and coarse pointers, and hexagons. */
export const MARK_SPACING = { fine: 24, coarse: 32, hexagon: 48 } as const;

/** Width (px) of a region hexagon, corner to corner. */
export const HEXAGON_SIZE = 44;

/** The semantic-zoom level of a map zoom: hexagons without names, hexagons with names, or site marks. */
export type ZoomLevel = 'world' | 'regions' | 'sites';

export function zoomLevelOf(zoom: number): ZoomLevel {
  if (zoom < WORLD_MAX_ZOOM) return 'world';
  if (zoom < CLUSTER_MAX_ZOOM) return 'regions';
  return 'sites';
}

/**
 * The six vertices of a flat-top hexagon centred on 0,0, `width` across corner to corner: two vertices
 * lie on the horizontal axis at plus and minus `width / 2`, and all six lie on the circle of radius
 * `width / 2`. Clockwise from the right-hand corner (y grows downward, as in SVG).
 */
export function hexagonPoints(width: number): [number, number][] {
  const radius = width / 2;
  return Array.from({ length: 6 }, (_, index) => {
    const angle = (Math.PI / 3) * index;
    return [radius * Math.cos(angle), radius * Math.sin(angle)] as [number, number];
  });
}

/** The hexagon as a closed SVG path (numbers rounded to 3 decimals, so the path text is stable). */
export function hexagonPath(width: number): string {
  const round = (value: number) => String(Math.round(value * 1000) / 1000 || 0);
  const [first, ...rest] = hexagonPoints(width);
  return `M${round(first![0])} ${round(first![1])}${rest.map(([x, y]) => `L${round(x)} ${round(y)}`).join('')}Z`;
}
