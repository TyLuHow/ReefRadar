import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  PLACE_ANNOUNCEMENT,
  TRAY_EMPTY,
  TRAY_EXPLAINER,
  VARIANCE_MISSING,
  axisTitle,
  methodLine,
  oneSiteLine,
  projectionFacts,
  soundAnnouncement,
  trayHeading,
} from '@/features/explore/atlas-copy';
import {
  CLUSTER_FIT_MAX_ZOOM,
  CLUSTER_MAX_ZOOM,
  HEXAGON_SIZE,
  MARK_SPACING,
  PROJECTION_PADDING,
  MIN_FIT_ROOM,
  SITE_FLY_ZOOM,
  TRAY_MIN_PLOT_WIDTH,
  WORLD_MAX_ZOOM,
  fitPadding,
  fitProjection,
  hexagonPath,
  hexagonPoints,
  parseDurationMs,
  trayPlacement,
  zoomLevelOf,
} from '@/features/explore/geometry';

// The real contract, read from the committed files: tests -> unit -> dashboard-next -> repo root.
const BUCKET = path.resolve(__dirname, '..', '..', '..', 'contracts', 'bucket');
const SITES = (JSON.parse(fs.readFileSync(path.join(BUCKET, 'v1', 'sites.json'), 'utf8')) as {
  sites: { site_id: string; reference_role: string; projection: { x: number; y: number } | null }[];
}).sites;
const MANIFEST = JSON.parse(fs.readFileSync(path.join(BUCKET, 'contract', 'v2.json'), 'utf8')) as {
  artifacts: { embeddings: { dim: number }; projection: { explained_variance_ratio: number[] } };
};

/** A manifest-shaped value with the given variance ratios and 1280 dimensions. */
const manifestWith = (ratios: number[], dim = 1280) => ({
  artifacts: { embeddings: { dim }, projection: { explained_variance_ratio: ratios } },
});

describe('hexagonPoints and hexagonPath (06-05)', () => {
  it('is flat-top: two vertices on the horizontal axis at plus and minus width / 2', () => {
    for (const width of [44, 52, 100]) {
      const points = hexagonPoints(width);
      expect(points).toHaveLength(6);
      const onAxis = points.filter(([, y]) => Math.abs(y) < 1e-9).map(([x]) => x);
      expect(onAxis.sort((a, b) => a - b)).toEqual([-width / 2, width / 2].map((value) => expect.closeTo(value, 9)));
      // The other four vertices sit on the two horizontal edges, at plus and minus half the height.
      const height = (width * Math.sqrt(3)) / 2;
      const off = points.filter(([, y]) => Math.abs(y) >= 1e-9);
      expect(off).toHaveLength(4);
      for (const [, y] of off) expect(Math.abs(y)).toBeCloseTo(height / 2, 9);
    }
  });

  it('puts every vertex on the circumscribed circle', () => {
    for (const [x, y] of hexagonPoints(HEXAGON_SIZE)) expect(Math.hypot(x, y)).toBeCloseTo(HEXAGON_SIZE / 2, 9);
  });

  it('has six equal sides and is centred on the origin', () => {
    const points = hexagonPoints(HEXAGON_SIZE);
    const sides = points.map((point, index) => {
      const next = points[(index + 1) % 6]!;
      return Math.hypot(next[0] - point[0], next[1] - point[1]);
    });
    for (const side of sides) expect(side).toBeCloseTo(HEXAGON_SIZE / 2, 9);
    expect(points.reduce((sum, [x]) => sum + x, 0)).toBeCloseTo(0, 9);
    expect(points.reduce((sum, [, y]) => sum + y, 0)).toBeCloseTo(0, 9);
  });

  it('draws a closed path of one move and five lines', () => {
    const path = hexagonPath(HEXAGON_SIZE);
    expect(path.startsWith('M')).toBe(true);
    expect(path.endsWith('Z')).toBe(true);
    expect(path.match(/L/g)).toHaveLength(5);
    expect(path.match(/M/g)).toHaveLength(1);
    expect(path).not.toContain('NaN');
    expect(path).not.toContain('-0 ');
  });
});

describe('parseDurationMs', () => {
  it('reads milliseconds and seconds, including the forms a CSS minifier writes', () => {
    expect(parseDurationMs('600ms')).toBe(600);
    expect(parseDurationMs('.6s')).toBeCloseTo(600, 9);
    expect(parseDurationMs('0.6s')).toBeCloseTo(600, 9);
    expect(parseDurationMs(' 1.5s ')).toBe(1500);
    expect(parseDurationMs('250MS')).toBe(250);
  });

  it('is 0 (a jump) for zero, negatives, and anything that is not a time', () => {
    for (const text of ['0ms', '0s', '0', '', 'auto', '-5ms', 'ms', '600', 'NaNms']) expect(parseDurationMs(text), text).toBe(0);
  });
});

describe('thresholds', () => {
  it('orders the zoom constants and names the levels', () => {
    expect(WORLD_MAX_ZOOM).toBeLessThan(CLUSTER_MAX_ZOOM);
    expect(SITE_FLY_ZOOM).toBeGreaterThanOrEqual(CLUSTER_MAX_ZOOM);
    expect(CLUSTER_FIT_MAX_ZOOM).toBeGreaterThan(SITE_FLY_ZOOM);
    expect(zoomLevelOf(WORLD_MAX_ZOOM - 0.01)).toBe('world');
    expect(zoomLevelOf(WORLD_MAX_ZOOM)).toBe('regions');
    expect(zoomLevelOf(CLUSTER_MAX_ZOOM - 0.01)).toBe('regions');
    expect(zoomLevelOf(CLUSTER_MAX_ZOOM)).toBe('sites');
    expect(zoomLevelOf(SITE_FLY_ZOOM)).toBe('sites');
  });

  it('keeps hexagons farther apart than coarse sites, and coarse farther than fine', () => {
    expect(MARK_SPACING.hexagon).toBeGreaterThan(MARK_SPACING.coarse);
    expect(MARK_SPACING.coarse).toBeGreaterThan(MARK_SPACING.fine);
    expect(HEXAGON_SIZE).toBeLessThanOrEqual(MARK_SPACING.hexagon);
  });
});

describe('fitProjection (06-09): the real projected sites', () => {
  const projected = SITES.filter((site) => site.projection !== null);
  const box = { width: 752, height: 357 };

  it('uses equal pixels per unit on both axes and keeps the extremes at least 8% inside the box', () => {
    const fit = fitProjection(SITES, box);
    const xs = projected.map((site) => fit.x(site.projection!.x));
    const ys = projected.map((site) => fit.y(site.projection!.y));
    // One shared scale: a unit step moves the same number of pixels on x and on y.
    expect(fit.x(1) - fit.x(0)).toBeCloseTo(fit.pxPerUnit, 9);
    expect(fit.y(0) - fit.y(1)).toBeCloseTo(fit.pxPerUnit, 9);
    // The limiting axis keeps 8% of its dimension clear; the other has at least as much.
    expect(Math.min(...xs)).toBeGreaterThanOrEqual(PROJECTION_PADDING * box.width - 1e-6);
    expect(Math.max(...xs)).toBeLessThanOrEqual(box.width * (1 - PROJECTION_PADDING) + 1e-6);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(PROJECTION_PADDING * box.height - 1e-6);
    expect(Math.max(...ys)).toBeLessThanOrEqual(box.height * (1 - PROJECTION_PADDING) + 1e-6);
  });

  it('keeps every 20 px mark fully inside the box, at the extremes and in a small box', () => {
    for (const small of [box, { width: 300, height: 120 }]) {
      const fit = fitProjection(SITES, small);
      for (const site of projected) {
        const x = fit.x(site.projection!.x);
        const y = fit.y(site.projection!.y);
        expect(x - 10).toBeGreaterThanOrEqual(0);
        expect(x + 10).toBeLessThanOrEqual(small.width);
        expect(y - 10).toBeGreaterThanOrEqual(0);
        expect(y + 10).toBeLessThanOrEqual(small.height);
      }
    }
  });

  it('inverts y: a larger projection y is higher on screen', () => {
    const fit = fitProjection(SITES, box);
    expect(fit.y(1)).toBeLessThan(fit.y(0));
  });

  it('is the same whatever order the domain sites come in, and a filtered domain would slide the marks', () => {
    const fit = fitProjection(SITES, box);
    const reversed = fitProjection([...SITES].reverse(), box);
    for (const site of projected) {
      expect(reversed.x(site.projection!.x)).toBeCloseTo(fit.x(site.projection!.x), 9);
      expect(reversed.y(site.projection!.y)).toBeCloseTo(fit.y(site.projection!.y), 9);
    }
    // This is why callers pass every contract site and never the filtered set: a subset moves the marks.
    const subset = fitProjection(projected.slice(0, 5), box);
    const moved = projected.some((site) => Math.abs(subset.x(site.projection!.x) - fit.x(site.projection!.x)) > 1);
    expect(moved).toBe(true);
  });

  it('gives no location-only site a position: they take no part in the domain', () => {
    const locationOnly = SITES.filter((site) => site.reference_role === 'location_only');
    expect(locationOnly.length).toBeGreaterThan(0);
    for (const site of locationOnly) expect(site.projection).toBeNull();
    const withOnly = fitProjection(locationOnly, box);
    expect(Number.isFinite(withOnly.x(0))).toBe(true);
    expect(withOnly.pxPerUnit).toBe(1);
  });

  it('centres a single site with no scale claim', () => {
    const fit = fitProjection([{ projection: { x: 3, y: -2 } }], box);
    expect(fit.x(3)).toBeCloseTo(box.width / 2, 9);
    expect(fit.y(-2)).toBeCloseTo(box.height / 2, 9);
  });
});

describe('trayPlacement (06-09)', () => {
  it('is beside the plot at 720 px and below it at 719 px', () => {
    expect(TRAY_MIN_PLOT_WIDTH).toBe(720);
    expect(trayPlacement(720)).toBe('beside');
    expect(trayPlacement(719)).toBe('below');
    expect(trayPlacement(1440)).toBe('beside');
    expect(trayPlacement(0)).toBe('below');
  });
});

describe('the sound-space copy (06-09)', () => {
  const ratios = MANIFEST.artifacts.projection.explained_variance_ratio;

  it('titles the axes from the contract ratios, rounded', () => {
    expect(axisTitle(0, ratios)).toBe('Component 1 · 18% of variance');
    expect(axisTitle(1, ratios)).toBe('Component 2 · 15%');
  });

  it('rounds a component at exactly x.5 percent half up (Math.round)', () => {
    expect(axisTitle(0, [0.125, 0.375])).toBe('Component 1 · 13% of variance');
    expect(axisTitle(1, [0.125, 0.375])).toBe('Component 2 · 38%');
  });

  it('states the total rounded from the exact sum (33 for the committed contract), with the manifest dimension', () => {
    expect(ratios[0]! + ratios[1]!).toBeCloseTo(0.32993314, 8);
    const line = methodLine(MANIFEST);
    expect(line).toContain('Position = PCA of SurfPerch embeddings, 33% of variance, axes have no units, distance is approximate.');
    expect(line).toContain(`computed from all ${MANIFEST.artifacts.embeddings.dim} dimensions`);
    expect(line.endsWith('Marks may overlap: the table lists every site.')).toBe(true);
  });

  it('rounds the total from the sum, never the sum of the rounded parts', () => {
    // 0.114 and 0.114 show as 11% and 11%, but together they are 22.8%: 23, not 22.
    expect(axisTitle(0, [0.114, 0.114])).toContain('11%');
    expect(methodLine(manifestWith([0.114, 0.114]))).toContain('23% of variance');
  });

  it('reads the dimension from the manifest, not from a typed number', () => {
    expect(methodLine(manifestWith([0.2, 0.1], 64))).toContain('all 64 dimensions');
  });

  it('says the variance is not recorded when the contract has none', () => {
    expect(VARIANCE_MISSING).toBe('Explained variance is not recorded for this contract version.');
    expect(methodLine(manifestWith([]))).toBe(VARIANCE_MISSING);
    expect(methodLine(manifestWith([0.2]))).toBe(VARIANCE_MISSING);
    expect(methodLine(manifestWith([0.2, Number.NaN]))).toBe(VARIANCE_MISSING);
    expect(methodLine(undefined)).toBe(VARIANCE_MISSING);
    expect(projectionFacts(manifestWith([]))).toBeNull();
    expect(projectionFacts(MANIFEST)).not.toBeNull();
  });

  it('heads the tray with a computed count, singular for one', () => {
    expect(trayHeading(1)).toBe('No acoustic position: 1 site');
    expect(trayHeading(6)).toBe('No acoustic position: 6 sites');
    expect(trayHeading(0)).toBe('No acoustic position: 0 sites');
    expect(TRAY_EXPLAINER).toBe('These sites have no embedding, so they cannot be placed by sound. Their locations are on the map.');
    expect(TRAY_EMPTY).toBe('Every site shown has an acoustic position.');
  });

  it('announces both layouts', () => {
    expect(soundAnnouncement(48, 6)).toBe('Sound layout. 48 sites placed by sound, 6 without an acoustic position.');
    expect(soundAnnouncement(1, 0)).toBe('Sound layout. 1 site placed by sound, 0 without an acoustic position.');
    expect(PLACE_ANNOUNCEMENT).toBe('Place layout.');
    expect(oneSiteLine('ind_H1')).toBe('One site: ind_H1.');
  });

  it('keeps room for a fit on a short map, where the sheet inset would otherwise leave none', () => {
    // A tall map keeps the full padding: pad, the note room and the sheet inset.
    expect(fitPadding(48, 0, 800)).toEqual({ top: 48, left: 48, right: 48, bottom: 72 });
    expect(fitPadding(48, 200, 800).bottom).toBe(272);
    // No height given: nothing is capped.
    expect(fitPadding(48, 200).bottom).toBe(272);
    // A landscape phone (about 230 px of map) with the sheet at Half (inset capped at 60 percent of the height).
    for (const height of [100, 180, 230, 300, 390]) {
      const padding = fitPadding(48, Math.round(height * 0.6), height);
      expect(height - padding.top - padding.bottom, `height ${height}`).toBeGreaterThan(0);
      if (height >= 48 + 48 + MIN_FIT_ROOM) expect(height - padding.top - padding.bottom, `height ${height}`).toBeGreaterThanOrEqual(MIN_FIT_ROOM);
    }
  });
});
