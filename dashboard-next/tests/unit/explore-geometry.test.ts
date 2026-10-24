import { describe, expect, it } from 'vitest';
import {
  CLUSTER_FIT_MAX_ZOOM,
  CLUSTER_MAX_ZOOM,
  HEXAGON_SIZE,
  MARK_SPACING,
  SITE_FLY_ZOOM,
  WORLD_MAX_ZOOM,
  hexagonPath,
  hexagonPoints,
  parseDurationMs,
  zoomLevelOf,
} from '@/features/explore/geometry';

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
