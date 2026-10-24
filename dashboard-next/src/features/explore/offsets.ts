/**
 * The overlap resolver (06-05, UI-SPEC "Overlap offsets (sites level)", RESEARCH Pattern 3): one pure
 * function of screen positions, shared by the site marks (spacing 24 or 32 px) and the region hexagons
 * (spacing 48 px). It knows nothing about the map, the DOM or React.
 *
 * Marks whose centres are strictly closer than the spacing form a group. Each group is laid out on
 * concentric rings around its centroid, in id order, from a fixed start angle, so the result is
 * deterministic and does not depend on the order of the input. Ring `k` has radius `spacing x k` and holds
 * at most `ringCapacity(k)` marks (6, 12, 18, 25, ...), the most that keeps neighbours on a ring at least
 * one spacing apart; rings are one spacing apart, so no two marks of a group are ever closer than the
 * spacing. A group's rings can reach a neighbouring group, so the layout is repeated, merging any groups
 * whose placed marks come within the spacing, until nothing is closer than the spacing (a fixed point
 * that always exists: one group). Offsets live on screen only: they never reach the URL or the data.
 *
 * Cost: union-find plus an all-pairs check per pass, for at most a few hundred marks, and the caller
 * runs it on `moveend` only, never per frame (T-06-05-01).
 */

export interface Placed {
  id: string;
  x: number;
  y: number;
}

export interface Resolved extends Placed {
  /** The true position the mark is displaced from; equal to the input position. */
  anchorX: number;
  anchorY: number;
  /** True when the mark was moved off its true position (it belongs to a group of two or more). */
  displaced: boolean;
}

/** Tolerance for floating-point error in "closer than the spacing" checks after trigonometry. */
const EPS = 1e-9;
/** The first mark of every ring sits straight above the group's centre. */
const START_ANGLE = -Math.PI / 2;

/** The most marks ring `k` (k >= 1) can hold with every neighbour on it at least one spacing apart. */
export function ringCapacity(k: number): number {
  // The ratio is an exact integer for k = 1 (pi / (pi / 6)); the epsilon keeps floating error from flooring it down.
  return Math.floor(Math.PI / Math.asin(1 / (2 * k)) + EPS);
}

/** Code-point order, so the layout never depends on the locale. */
function byId(a: Placed, b: Placed): number {
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** A union-find over `size` items; the root of a set is its smallest member, so merging order never matters. */
class Sets {
  private readonly parent: number[];

  constructor(size: number) {
    this.parent = Array.from({ length: size }, (_, index) => index);
  }

  find(item: number): number {
    let root = item;
    while (this.parent[root] !== root) root = this.parent[root]!;
    // Path compression.
    let current = item;
    while (this.parent[current] !== root) {
      const next = this.parent[current]!;
      this.parent[current] = root;
      current = next;
    }
    return root;
  }

  union(a: number, b: number): void {
    const rootA = this.find(a);
    const rootB = this.find(b);
    if (rootA === rootB) return;
    if (rootA < rootB) this.parent[rootB] = rootA;
    else this.parent[rootA] = rootB;
  }
}

/** The positions of one group's members (given in id order) on rings around the members' centroid. */
function layoutGroup(members: readonly Placed[], spacing: number): { x: number; y: number }[] {
  // Summed in id order, so the centroid is the same for any input order.
  const cx = members.reduce((sum, member) => sum + member.x, 0) / members.length;
  const cy = members.reduce((sum, member) => sum + member.y, 0) / members.length;
  const positions: { x: number; y: number }[] = [];
  let remaining = members.length;
  for (let ring = 1; remaining > 0; ring += 1) {
    const placed = Math.min(ringCapacity(ring), remaining);
    const radius = spacing * ring;
    for (let slot = 0; slot < placed; slot += 1) {
      const angle = START_ANGLE + (2 * Math.PI * slot) / placed;
      positions.push({ x: cx + radius * Math.cos(angle), y: cy + radius * Math.sin(angle) });
    }
    remaining -= placed;
  }
  return positions;
}

/**
 * Spread marks whose centres are closer than `spacing` apart. Returns one item per input point, in id
 * order. A mark that is not within `spacing` of any other keeps its position (`displaced` false); a
 * group's members are placed on rings (see the module comment) with `displaced` true.
 */
export function resolveOffsets(points: readonly Placed[], spacing: number): Resolved[] {
  const sorted = [...points].sort(byId);
  const count = sorted.length;
  if (count === 0) return [];

  // 1. Groups: centres strictly closer than the spacing (exactly one spacing apart is not a collision).
  const groups = new Sets(count);
  for (let i = 0; i < count; i += 1) {
    for (let j = i + 1; j < count; j += 1) {
      if (Math.hypot(sorted[i]!.x - sorted[j]!.x, sorted[i]!.y - sorted[j]!.y) < spacing) groups.union(i, j);
    }
  }

  // 2. Lay the groups out; merge groups whose placed marks come closer than the spacing; repeat.
  for (;;) {
    const members = new Map<number, number[]>();
    for (let index = 0; index < count; index += 1) {
      const root = groups.find(index);
      const list = members.get(root);
      if (list === undefined) members.set(root, [index]);
      else list.push(index);
    }
    const placed: { x: number; y: number }[] = Array.from({ length: count });
    for (const indices of members.values()) {
      if (indices.length === 1) {
        const only = indices[0]!;
        placed[only] = { x: sorted[only]!.x, y: sorted[only]!.y };
        continue;
      }
      // `indices` ascend, and `sorted` is in id order, so the members are in id order.
      const positions = layoutGroup(indices.map((index) => sorted[index]!), spacing);
      indices.forEach((index, slot) => {
        placed[index] = positions[slot]!;
      });
    }

    let merged = false;
    for (let i = 0; i < count; i += 1) {
      for (let j = i + 1; j < count; j += 1) {
        if (groups.find(i) === groups.find(j)) continue;
        if (Math.hypot(placed[i]!.x - placed[j]!.x, placed[i]!.y - placed[j]!.y) < spacing - EPS) {
          groups.union(i, j);
          merged = true;
        }
      }
    }
    if (merged) continue;

    return sorted.map((point, index) => {
      const size = members.get(groups.find(index))!.length;
      return {
        id: point.id,
        x: placed[index]!.x,
        y: placed[index]!.y,
        anchorX: point.x,
        anchorY: point.y,
        displaced: size > 1,
      };
    });
  }
}
