/**
 * The compare set rules (06-03, UI-SPEC "Bench", Compare set): up to three site ids, each with a
 * committed recording, in insertion order. The order assigns the slots A, B and C.
 */

/** The most recordings the compare set holds. */
export const MAX_COMPARE = 3;

const SLOTS = ['A', 'B', 'C'] as const;
export type CompareSlot = (typeof SLOTS)[number];

/** The slot letter of the member at `index` (0 is A). */
export function compareSlot(index: number): CompareSlot {
  const slot = SLOTS[index];
  if (slot === undefined) throw new RangeError(`compare slot ${index} is outside 0 to ${SLOTS.length - 1}`);
  return slot;
}

export type CompareAddReason = 'no-recording' | 'full' | 'present';

/**
 * Why `id` cannot be added to the compare set `cmp`, or null when it can. A site without a recording
 * cannot join; an id already in the set is `present` (the control then removes it); a full set takes no more.
 */
export function compareAddReason(id: string, cmp: readonly string[], recorded: ReadonlySet<string>): CompareAddReason | null {
  if (cmp.includes(id)) return 'present';
  if (!recorded.has(id)) return 'no-recording';
  if (cmp.length >= MAX_COMPARE) return 'full';
  return null;
}

/** Announced after a site joins the compare set: "Added {id} to compare as {A|B|C}.". */
export function compareAddedAnnouncement(id: string, slot: CompareSlot): string {
  return `Added ${id} to compare as ${slot}.`;
}

/** Announced after a site leaves the compare set: "Removed {id} from compare.". */
export function compareRemovedAnnouncement(id: string): string {
  return `Removed ${id} from compare.`;
}

/** Tooltip text for the two reasons that disable an add control. */
export const COMPARE_REASON_TEXT = {
  'no-recording': 'No recording for this site.',
  full: `Compare holds up to ${MAX_COMPARE} recordings.`,
} as const;
