import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { deriveClusters } from '@/features/explore/derive';
import { MARK_SPACING } from '@/features/explore/geometry';
import { resolveOffsets, ringCapacity, type Placed, type Resolved } from '@/features/explore/offsets';

/**
 * The shared overlap resolver (06-05, UI-SPEC "Overlap offsets", RESEARCH Pattern 3): a pure function of
 * screen positions. The Web Mercator projector lives in this file only, so no unused code ships. Real
 * coordinates come from contracts/bucket/v1/sites.json; no coordinate or count is typed here.
 */

// tests/unit -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: ContractSite[] }).sites;

const EPS = 1e-9;

/** A small seeded generator, so every cloud is reproducible. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffled<T>(items: readonly T[], random: () => number): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    [copy[i], copy[j]] = [copy[j]!, copy[i]!];
  }
  return copy;
}

function closestPair(items: readonly { x: number; y: number }[]): number {
  let best = Infinity;
  for (let i = 0; i < items.length; i += 1) {
    for (let j = i + 1; j < items.length; j += 1) best = Math.min(best, Math.hypot(items[i]!.x - items[j]!.x, items[i]!.y - items[j]!.y));
  }
  return best;
}

// ---- Web Mercator (MapLibre: the world is 512 x 2^z px wide) ---------------------

const TILE = 512;

function mercator(lng: number, lat: number, zoom: number): { x: number; y: number } {
  const size = TILE * 2 ** zoom;
  const sin = Math.sin((lat * Math.PI) / 180);
  return { x: ((lng + 180) / 360) * size, y: (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * size };
}

/** The zoom at which `fitBounds` over every site fills a `width` x `height` box with `padding` on each side. */
function fitZoom(sites: readonly ContractSite[], width: number, height: number, padding: number): { zoom: number; centre: { x: number; y: number } } {
  const at0 = sites.map((site) => mercator(site.longitude, site.latitude, 0));
  const xs = at0.map((p) => p.x);
  const ys = at0.map((p) => p.y);
  const spanX = Math.max(...xs) - Math.min(...xs);
  const spanY = Math.max(...ys) - Math.min(...ys);
  const zoom = Math.min(Math.log2((width - 2 * padding) / spanX), Math.log2((height - 2 * padding) / spanY));
  const scale = 2 ** zoom;
  return { zoom, centre: { x: ((Math.max(...xs) + Math.min(...xs)) / 2) * scale, y: ((Math.max(...ys) + Math.min(...ys)) / 2) * scale } };
}

function project(lng: number, lat: number, zoom: number, centre: { x: number; y: number }, width: number, height: number): { x: number; y: number } {
  const p = mercator(lng, lat, zoom);
  return { x: p.x - centre.x + width / 2, y: p.y - centre.y + height / 2 };
}

// ---- the resolver -------------------------------------------------------------

describe('ringCapacity', () => {
  it('is 6, 12, 18 and 25 for rings 1 to 4 (chord at least one spacing on every ring)', () => {
    expect([1, 2, 3, 4].map(ringCapacity)).toEqual([6, 12, 18, 25]);
  });
});

describe('resolveOffsets: the basics', () => {
  it('returns [] for no points', () => {
    expect(resolveOffsets([], 24)).toEqual([]);
  });

  it('returns a single point unchanged and not displaced', () => {
    expect(resolveOffsets([{ id: 'a', x: 10, y: 20 }], 24)).toEqual([
      { id: 'a', x: 10, y: 20, anchorX: 10, anchorY: 20, displaced: false },
    ]);
  });

  it('groups only centres strictly closer than the spacing', () => {
    const exact = resolveOffsets(
      [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 24, y: 0 },
      ],
      24,
    );
    expect(exact.every((item) => !item.displaced && item.x === item.anchorX && item.y === item.anchorY)).toBe(true);

    const close = resolveOffsets(
      [
        { id: 'a', x: 0, y: 0 },
        { id: 'b', x: 23.9, y: 0 },
      ],
      24,
    );
    expect(close.every((item) => item.displaced)).toBe(true);
    expect(closestPair(close)).toBeGreaterThanOrEqual(24 - EPS);
  });

  it('keeps every anchor equal to the input position', () => {
    const points: Placed[] = [
      { id: 'a', x: 5, y: 5 },
      { id: 'b', x: 8, y: 6 },
      { id: 'c', x: 300, y: 300 },
    ];
    const resolved = resolveOffsets(points, 24);
    for (const point of points) {
      const item = resolved.find((candidate) => candidate.id === point.id)!;
      expect(item.anchorX).toBe(point.x);
      expect(item.anchorY).toBe(point.y);
    }
    expect(resolved.find((item) => item.id === 'c')!.displaced).toBe(false);
  });

  it('places the first member of a group straight above the group centre, on ring 1', () => {
    const resolved = resolveOffsets(
      [
        { id: 'b', x: 100, y: 100 },
        { id: 'a', x: 100, y: 100 },
      ],
      24,
    );
    const a = resolved.find((item) => item.id === 'a')!;
    const b = resolved.find((item) => item.id === 'b')!;
    expect(a.x).toBeCloseTo(100, 9);
    expect(a.y).toBeCloseTo(100 - 24, 9);
    expect(b.x).toBeCloseTo(100, 9);
    expect(b.y).toBeCloseTo(100 + 24, 9);
  });

  it('draws two sites with identical coordinates as two separate marks', () => {
    const resolved = resolveOffsets(
      [
        { id: 'one', x: 50, y: 50 },
        { id: 'two', x: 50, y: 50 },
      ],
      24,
    );
    expect(resolved).toHaveLength(2);
    expect(new Set(resolved.map((item) => item.id)).size).toBe(2);
    expect(closestPair(resolved)).toBeGreaterThanOrEqual(24 - EPS);
    expect(resolved.every((item) => item.displaced)).toBe(true);
  });

  it('fills ring 1 with six and puts the seventh member on ring 2, in id order', () => {
    const points: Placed[] = Array.from({ length: 7 }, (_, index) => ({ id: `s${index}`, x: 200, y: 200 }));
    const resolved = resolveOffsets(points, 24);
    const radius = (item: Resolved) => Math.hypot(item.x - 200, item.y - 200);
    for (let index = 0; index < 6; index += 1) expect(radius(resolved.find((item) => item.id === `s${index}`)!)).toBeCloseTo(24, 9);
    expect(radius(resolved.find((item) => item.id === 's6')!)).toBeCloseTo(48, 9);
  });

  it('returns items in id order (code-point), not input order', () => {
    const resolved = resolveOffsets(
      [
        { id: 'b', x: 0, y: 0 },
        { id: 'a', x: 500, y: 500 },
        { id: 'B', x: 900, y: 900 },
      ],
      24,
    );
    expect(resolved.map((item) => item.id)).toEqual(['B', 'a', 'b']);
  });
});

describe('resolveOffsets: properties over seeded clouds', () => {
  function cloud(random: () => number, count: number, box: number, duplicates: boolean): Placed[] {
    const points: Placed[] = [];
    for (let index = 0; index < count; index += 1) {
      const previous = points[Math.floor(random() * points.length)];
      points.push(
        duplicates && previous !== undefined && random() < 0.2
          ? { id: `p${String(index).padStart(3, '0')}`, x: previous.x, y: previous.y }
          : { id: `p${String(index).padStart(3, '0')}`, x: random() * box, y: random() * box },
      );
    }
    return points;
  }

  it('never leaves two marks closer than the spacing, for clouds of 2 to 60 points', () => {
    const random = mulberry32(20261024);
    for (const spacing of [MARK_SPACING.fine, MARK_SPACING.coarse, MARK_SPACING.hexagon]) {
      for (let count = 2; count <= 60; count += 1) {
        for (const [box, duplicates] of [[120, false], [400, false], [60, true]] as const) {
          const resolved = resolveOffsets(cloud(random, count, box, duplicates), spacing);
          expect(resolved).toHaveLength(count);
          expect(closestPair(resolved), `${count} points, box ${box}, spacing ${spacing}`).toBeGreaterThanOrEqual(spacing - EPS);
        }
      }
    }
  });

  it('gives the same result for any input order', () => {
    const random = mulberry32(7);
    for (let round = 0; round < 25; round += 1) {
      const points = cloud(random, 2 + Math.floor(random() * 58), 150, round % 2 === 0);
      const expected = JSON.stringify(resolveOffsets(points, 24));
      for (let shuffle = 0; shuffle < 4; shuffle += 1) {
        expect(JSON.stringify(resolveOffsets(shuffled(points, random), 24))).toBe(expected);
      }
    }
  });

  it('displaces nothing when every pair is at least one spacing apart', () => {
    const random = mulberry32(99);
    const points: Placed[] = [];
    while (points.length < 40) {
      const candidate = { id: `q${points.length}`, x: random() * 2000, y: random() * 2000 };
      if (points.every((point) => Math.hypot(point.x - candidate.x, point.y - candidate.y) >= 24)) points.push(candidate);
    }
    const resolved = resolveOffsets(points, 24);
    expect(resolved.every((item) => !item.displaced)).toBe(true);
  });
});

describe('resolveOffsets: the real contract', () => {
  const clusters = deriveClusters(SITES);

  it('keeps the seven region hexagons 48 px apart at the default fit of Atlas widths 752, 592 and 390', () => {
    expect(clusters.length).toBeGreaterThan(1);
    for (const width of [752, 592, 390]) {
      const height = 560;
      const { zoom, centre } = fitZoom(SITES, width, height, 48);
      const points = clusters.map((cluster) => ({
        id: cluster.slug,
        ...project(cluster.centroid.lng, cluster.centroid.lat, zoom, centre, width, height),
      }));
      const resolved = resolveOffsets(points, MARK_SPACING.hexagon);
      expect(resolved).toHaveLength(clusters.length);
      expect(closestPair(resolved), `width ${width}`).toBeGreaterThanOrEqual(MARK_SPACING.hexagon - EPS);
    }
  });

  it('spreads the 21 South Sulawesi sites into a deterministic ring blob at zoom 7, no pair closer than 24 px', () => {
    const sulawesi = clusters.find((cluster) => cluster.region === 'South Sulawesi');
    expect(sulawesi).toBeDefined();
    // More sites than fit on ring 1, so the blob needs at least two rings.
    expect(sulawesi!.sites.length).toBeGreaterThan(ringCapacity(1));
    const zoom = 7;
    const centre = mercator(sulawesi!.centroid.lng, sulawesi!.centroid.lat, zoom);
    const points = sulawesi!.sites.map((site) => ({ id: site.site_id, ...project(site.longitude, site.latitude, zoom, centre, 800, 600) }));
    const resolved = resolveOffsets(points, MARK_SPACING.fine);
    expect(resolved).toHaveLength(sulawesi!.sites.length);
    expect(resolved.every((item) => item.displaced)).toBe(true);
    expect(closestPair(resolved)).toBeGreaterThanOrEqual(MARK_SPACING.fine - EPS);
    // Rings around the group centre: the nearest ring is one spacing out, and nothing sits on the centre.
    const middle = { x: points.reduce((s, p) => s + p.x, 0) / points.length, y: points.reduce((s, p) => s + p.y, 0) / points.length };
    const radii = resolved.map((item) => Math.hypot(item.x - middle.x, item.y - middle.y));
    expect(Math.min(...radii)).toBeGreaterThanOrEqual(MARK_SPACING.fine - 1e-6);
    // The same input again gives the same positions.
    expect(JSON.stringify(resolveOffsets(points, MARK_SPACING.fine))).toBe(JSON.stringify(resolved));
  });
});
