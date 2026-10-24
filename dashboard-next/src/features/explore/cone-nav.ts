/**
 * Spatial navigation and hit testing for the mark layer (06-07, UI-SPEC "Keyboard (one composite)" and
 * named exemption E-1). Pure functions of screen positions: no DOM, no React, no camera. The caller
 * passes the positions of the marks drawn now (a mark's key, and the centre of the mark as drawn, after
 * overlap offsets).
 *
 * Every tie and every unsorted list is broken by id in code-point order, so the same marks in the same
 * places always give the same answer, whatever order the map held them in.
 */

export type ArrowKey = 'ArrowUp' | 'ArrowDown' | 'ArrowLeft' | 'ArrowRight';

/** Screen pixels: x grows to the right, y grows downward. */
export interface ScreenPoint {
  x: number;
  y: number;
}

export type MarkPositions = ReadonlyMap<string, ScreenPoint>;

/** The unit vector of each arrow on the screen (y grows downward). */
const DIRECTION: Record<ArrowKey, ScreenPoint> = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
};

/** Code-point order, so the first mark is the same in every locale. */
function compareIds(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/**
 * The nearest other mark whose direction from `fromId` lies within 45 degrees (inclusive) of the arrow's
 * screen direction, or null when there is none, `fromId` is unknown, or there are no other marks. A mark at
 * exactly the same point has no direction and is never chosen. Distance ties go to the smaller id.
 */
export function nextByCone(fromId: string, key: ArrowKey, positions: MarkPositions): string | null {
  const from = positions.get(fromId);
  if (from === undefined) return null;
  const direction = DIRECTION[key];
  let best: { id: string; distanceSquared: number } | null = null;
  for (const [id, point] of positions) {
    if (id === fromId) continue;
    const dx = point.x - from.x;
    const dy = point.y - from.y;
    // The component along the arrow and the component across it. Within 45 degrees means along >= |across|.
    const along = dx * direction.x + dy * direction.y;
    const across = dx * direction.y - dy * direction.x;
    if (along <= 0 || along < Math.abs(across)) continue;
    const distanceSquared = dx * dx + dy * dy;
    if (best === null || distanceSquared < best.distanceSquared || (distanceSquared === best.distanceSquared && compareIds(id, best.id) < 0)) {
      best = { id, distanceSquared };
    }
  }
  return best === null ? null : best.id;
}

/** The first id in code-point order, or null when there are no marks (Home). */
export function firstById(positions: MarkPositions): string | null {
  let first: string | null = null;
  for (const id of positions.keys()) {
    if (first === null || compareIds(id, first) < 0) first = id;
  }
  return first;
}

/** The last id in code-point order, or null when there are no marks (End). */
export function lastById(positions: MarkPositions): string | null {
  let last: string | null = null;
  for (const id of positions.keys()) {
    if (last === null || compareIds(id, last) > 0) last = id;
  }
  return last;
}

/**
 * The mark whose centre is nearest `point` among those within `radius` px (inclusive), the smaller id on a
 * tie, and null when none is that close. Where 44 px hit areas overlap, a press goes to this mark (E-1).
 */
export function nearestMark(point: ScreenPoint, positions: MarkPositions, radius: number): string | null {
  const limit = radius * radius;
  let best: { id: string; distanceSquared: number } | null = null;
  for (const [id, centre] of positions) {
    const distanceSquared = (centre.x - point.x) ** 2 + (centre.y - point.y) ** 2;
    if (distanceSquared > limit) continue;
    if (best === null || distanceSquared < best.distanceSquared || (distanceSquared === best.distanceSquared && compareIds(id, best.id) < 0)) {
      best = { id, distanceSquared };
    }
  }
  return best === null ? null : best.id;
}
