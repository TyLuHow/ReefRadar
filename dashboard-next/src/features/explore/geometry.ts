/**
 * Atlas geometry and thresholds (06-05, UI-SPEC "Semantic zoom" and "Marks"). Pure values and functions,
 * no React and no DOM, so the thresholds are named once and tuned in one place.
 *
 * The zoom numbers are MapLibre's (512 px tiles: the world is 512 x 2^z px wide). The two thresholds are
 * defaults the visual review tunes against the real clusters (UI-SPEC unresolved row "Semantic zoom
 * thresholds"; RESEARCH assumption A2).
 */

import { extent } from 'd3-array';
import { scaleLinear } from 'd3-scale';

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
/** Extra room (px) at the bottom of a fit: on a narrow map the offset note is two lines (50 px) and must not cover a mark. */
export const OFFSET_NOTE_ROOM = 24;

/** The least vertical room (px) a fit keeps between its top and bottom padding. MapLibre refuses a fit with none. */
export const MIN_FIT_ROOM = 48;

/**
 * The padding of a fit. `inset` is what else covers the bottom of the map (the Inspector sheet). `height` is the map's
 * height (px): the bottom padding is capped so `MIN_FIT_ROOM` px stay between the paddings, because a fit whose padding
 * leaves no room is ignored by MapLibre and the camera would not move at all (short landscape phones with the sheet at Half).
 */
export function fitPadding(
  pad: number = FIT_PADDING,
  inset = 0,
  height: number = Number.POSITIVE_INFINITY,
): { top: number; left: number; right: number; bottom: number } {
  const bottom = Math.min(pad + OFFSET_NOTE_ROOM + inset, Math.max(pad, height - pad - MIN_FIT_ROOM));
  return { top: pad, left: pad, right: pad, bottom };
}

/** Minimum centre spacing (px) of marks after offsets: site marks on fine and coarse pointers, and hexagons. */
export const MARK_SPACING = { fine: 24, coarse: 32, hexagon: 48 } as const;

/** Width (px) of a region hexagon, corner to corner. */
export const HEXAGON_SIZE = 44;

/**
 * A CSS time (`600ms`, `.6s`, `0s`) in milliseconds, or 0 when it is not one. A computed custom property
 * keeps the text the stylesheet gave it, and the production CSS minifier rewrites `600ms` as `.6s` and
 * `0ms` as `0s`, so the unit must be read, never assumed.
 */
export function parseDurationMs(text: string): number {
  const match = /^\s*([+-]?(?:\d+\.?\d*|\.\d+))(ms|s)\s*$/i.exec(text);
  if (match === null) return 0;
  const value = Number(match[1]) * (match[2]!.toLowerCase() === 's' ? 1000 : 1);
  return Number.isFinite(value) && value > 0 ? value : 0;
}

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

// ---- sound-space projection (06-09) ---------------------------------------------------------------

/** Share of the plot box (per side) kept clear around the projected sites: UI-SPEC "Plot geometry", 8%. */
export const PROJECTION_PADDING = 0.08;

/** The tray sits beside the plot when the plot area is at least this wide (px), and below it when narrower. */
export const TRAY_MIN_PLOT_WIDTH = 720;

/** Where the not-positioned tray goes for a plot area `plotWidth` px wide (UI-SPEC "Not-positioned tray"). */
export function trayPlacement(plotWidth: number): 'beside' | 'below' {
  return plotWidth >= TRAY_MIN_PLOT_WIDTH ? 'beside' : 'below';
}

/** Half the side (px) of a plot mark: the smallest clear margin that keeps a mark at an extreme fully inside the box. */
const MARK_HALF_PX = 12;

/** The plot's frame in pixels. */
export interface PlotBox {
  width: number;
  height: number;
}

/** The two scales of the plot and their shared pixels-per-unit. */
export interface ProjectionFit {
  /** Screen x (px from the box's left edge) of a projection x. */
  x: (value: number) => number;
  /** Screen y (px from the box's top edge) of a projection y; larger y is higher on screen. */
  y: (value: number) => number;
  /** Pixels per projection unit, the same on both axes (the plane is never stretched). */
  pxPerUnit: number;
}

/** A site as far as the projection fit is concerned: location-only sites have no projection and take no part. */
export interface ProjectedSite {
  projection: { x: number; y: number } | null;
}

/**
 * Fit the contract's PCA positions into `box` (UI-SPEC "Plot geometry"). Linear scales with equal units per
 * pixel on both axes (the smaller of the two fits, so the plane is letterboxed, never stretched), centred, y
 * inverted for screen space. The domain is the extent of `domainSites` and nothing else: callers pass every
 * contract site and never the filtered set, so filtering cannot slide a mark. At least 8% of the box (and
 * never less than a mark's radius) is kept clear on each side, so marks at the extremes are fully inside.
 * A single site, or sites on one line, leave that axis with no span: it is centred at one pixel per unit.
 */
export function fitProjection(domainSites: readonly ProjectedSite[], box: PlotBox): ProjectionFit {
  const points = domainSites.flatMap((site) => (site.projection === null ? [] : [site.projection]));
  const [x0 = 0, x1 = 0] = extent(points, (point) => point.x);
  const [y0 = 0, y1 = 0] = extent(points, (point) => point.y);
  const width = Math.max(0, box.width);
  const height = Math.max(0, box.height);
  const clearX = Math.max(PROJECTION_PADDING * width, MARK_HALF_PX);
  const clearY = Math.max(PROJECTION_PADDING * height, MARK_HALF_PX);
  const fits: number[] = [];
  if (x1 > x0) fits.push(Math.max(0, width - 2 * clearX) / (x1 - x0));
  if (y1 > y0) fits.push(Math.max(0, height - 2 * clearY) / (y1 - y0));
  const pxPerUnit = fits.length === 0 ? 1 : Math.max(Math.min(...fits), Number.EPSILON);
  const centreX = (x0 + x1) / 2;
  const centreY = (y0 + y1) / 2;
  const halfX = width / 2 / pxPerUnit;
  const halfY = height / 2 / pxPerUnit;
  const x = scaleLinear()
    .domain([centreX - halfX, centreX + halfX])
    .range([0, width]);
  const y = scaleLinear()
    .domain([centreY - halfY, centreY + halfY])
    .range([height, 0]);
  return { x: (value) => x(value), y: (value) => y(value), pxPerUnit };
}
