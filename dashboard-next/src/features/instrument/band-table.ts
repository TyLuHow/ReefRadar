import type { BandDefinition } from './BandToggle';

/**
 * The one band table (LISTEN-04, 07-01). Every band edge the app plays, draws or prints comes from
 * `BAND_TABLE`; no other module defines an edge pair. Two bands, named by frequency only, in this order:
 * Low (50 to 800 Hz) and High (2 to 7 kHz). Both are backed by `lamont2021` and `williams2022`
 * (src/data/citations.json). The 800 Hz to 2 kHz gap belongs to neither band: it is heard only in the
 * unfiltered recording, which is what playing both bands means.
 */

export type BandId = 'low' | 'high';

/** A pass band in hertz. */
export interface BandEdges {
  lowHz: number;
  highHz: number;
}

export interface BandTableEntry extends BandDefinition {
  id: BandId;
  /** The studies the band edges rest on, keys of src/data/citations.json. */
  citationIds: readonly ['lamont2021', 'williams2022'];
}

export const BAND_TABLE: readonly BandTableEntry[] = [
  { id: 'low', label: 'Low', lowHz: 50, highHz: 800, citationIds: ['lamont2021', 'williams2022'] },
  { id: 'high', label: 'High', lowHz: 2000, highHz: 7000, citationIds: ['lamont2021', 'williams2022'] },
];

/**
 * What the engine should play for a selection of band ids: `null` (the unfiltered recording) when every
 * band in the table is selected, and that band's edges when exactly one is. A selection naming no known
 * band also reads as the unfiltered recording, so playback is never silent.
 */
export function bandEdgesForSelection(selected: Iterable<string>): BandEdges | null {
  const chosen = new Set(selected);
  const picked = BAND_TABLE.filter((band) => chosen.has(band.id));
  if (picked.length === 0 || picked.length === BAND_TABLE.length) return null;
  const [only] = picked;
  return { lowHz: only.lowHz, highHz: only.highHz };
}
