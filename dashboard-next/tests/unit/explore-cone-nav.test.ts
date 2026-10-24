import { describe, expect, it } from 'vitest';
import { firstById, lastById, nearestMark, nextByCone, type MarkPositions } from '@/features/explore/cone-nav';

/** Marks at the given screen positions; the id is the map key. */
function marks(entries: Record<string, [number, number]>): MarkPositions {
  return new Map(Object.entries(entries).map(([id, [x, y]]) => [id, { x, y }]));
}

/** A point `distance` px from the origin at `degrees` off the +x axis, measured towards +y (screen down). */
function polar(distance: number, degrees: number): [number, number] {
  const radians = (degrees * Math.PI) / 180;
  return [distance * Math.cos(radians), distance * Math.sin(radians)];
}

describe('nextByCone (06-07)', () => {
  it('finds a neighbour 30 degrees off the right axis for ArrowRight and nothing for ArrowLeft', () => {
    const positions = marks({ here: [0, 0], there: polar(100, 30) });
    expect(nextByCone('here', 'ArrowRight', positions)).toBe('there');
    expect(nextByCone('here', 'ArrowLeft', positions)).toBeNull();
  });

  it('treats screen y as growing downward', () => {
    const positions = marks({ here: [0, 0], above: [0, -50], below: [0, 50] });
    expect(nextByCone('here', 'ArrowUp', positions)).toBe('above');
    expect(nextByCone('here', 'ArrowDown', positions)).toBe('below');
  });

  it('puts a neighbour exactly 45 degrees off axis inside the cone and 46 degrees outside, on all four arrows', () => {
    const inside = marks({ here: [0, 0], there: [40, 40] });
    expect(nextByCone('here', 'ArrowRight', inside)).toBe('there');
    expect(nextByCone('here', 'ArrowDown', inside)).toBe('there');
    const outsideRight = marks({ here: [0, 0], there: polar(100, 46) });
    expect(nextByCone('here', 'ArrowRight', outsideRight)).toBeNull();
    // The same mark is 44 degrees off the down axis.
    expect(nextByCone('here', 'ArrowDown', outsideRight)).toBe('there');
    const upLeft = marks({ here: [0, 0], there: [-40, -40] });
    expect(nextByCone('here', 'ArrowLeft', upLeft)).toBe('there');
    expect(nextByCone('here', 'ArrowUp', upLeft)).toBe('there');
    expect(nextByCone('here', 'ArrowRight', upLeft)).toBeNull();
  });

  it('prefers the nearer of two candidates over the farther one', () => {
    const positions = marks({ here: [0, 0], far: [200, 0], near: [60, 20] });
    expect(nextByCone('here', 'ArrowRight', positions)).toBe('near');
  });

  it('breaks an equal distance by the smaller id, whatever order the marks were added in', () => {
    const forward = marks({ here: [0, 0], b: [50, 0], a: [0, 50], c: [50, 0.0] });
    expect(nextByCone('here', 'ArrowRight', forward)).toBe('b');
    const one = marks({ here: [0, 0], z: [30, 10], m: [30, -10] });
    const other = marks({ m: [30, -10], z: [30, 10], here: [0, 0] });
    expect(nextByCone('here', 'ArrowRight', one)).toBe('m');
    expect(nextByCone('here', 'ArrowRight', other)).toBe('m');
  });

  it('never returns the mark it starts from or a mark at exactly the same point', () => {
    expect(nextByCone('here', 'ArrowRight', marks({ here: [0, 0] }))).toBeNull();
    expect(nextByCone('here', 'ArrowRight', marks({ here: [5, 5], twin: [5, 5] }))).toBeNull();
  });

  it('returns null for an empty map and for an unknown starting id', () => {
    expect(nextByCone('here', 'ArrowRight', marks({}))).toBeNull();
    expect(nextByCone('missing', 'ArrowRight', marks({ here: [0, 0], there: [10, 0] }))).toBeNull();
  });
});

describe('firstById and lastById (06-07)', () => {
  it('order by id in code-point order, not by insertion or position', () => {
    const positions = marks({ ind_H2: [0, 0], aus_A1: [900, 900], ind_D1: [5, 5], ind_H10: [1, 1] });
    expect(firstById(positions)).toBe('aus_A1');
    expect(lastById(positions)).toBe('ind_H2');
    // Code-point order: "ind_H10" sorts before "ind_H2" (the character 1 precedes 2), and upper case precedes lower case.
    expect(firstById(marks({ ind_H2: [0, 0], ind_H10: [1, 1] }))).toBe('ind_H10');
    expect(firstById(marks({ b: [0, 0], B: [1, 1] }))).toBe('B');
    expect(lastById(marks({ b: [0, 0], B: [1, 1] }))).toBe('b');
  });

  it('return the only mark for both, and null for an empty map', () => {
    expect(firstById(marks({ only: [0, 0] }))).toBe('only');
    expect(lastById(marks({ only: [0, 0] }))).toBe('only');
    expect(firstById(marks({}))).toBeNull();
    expect(lastById(marks({}))).toBeNull();
  });
});

describe('nearestMark (06-07, named exemption E-1)', () => {
  it('returns the mark with the nearest centre among those within the radius', () => {
    const positions = marks({ a: [0, 0], b: [20, 0], c: [100, 100] });
    expect(nearestMark({ x: 12, y: 0 }, positions, 22)).toBe('b');
    expect(nearestMark({ x: 8, y: 0 }, positions, 22)).toBe('a');
    expect(nearestMark({ x: 1, y: 1 }, positions, 22)).toBe('a');
  });

  it('takes the smaller id on a tie', () => {
    const positions = marks({ zed: [0, 0], abe: [20, 0] });
    expect(nearestMark({ x: 10, y: 0 }, positions, 22)).toBe('abe');
    const reversed = marks({ abe: [20, 0], zed: [0, 0] });
    expect(nearestMark({ x: 10, y: 0 }, reversed, 22)).toBe('abe');
  });

  it('counts the radius as inclusive and returns null when no centre is that close', () => {
    const positions = marks({ a: [0, 0] });
    expect(nearestMark({ x: 22, y: 0 }, positions, 22)).toBe('a');
    expect(nearestMark({ x: 22.5, y: 0 }, positions, 22)).toBeNull();
    expect(nearestMark({ x: 0, y: 0 }, marks({}), 22)).toBeNull();
  });
});
