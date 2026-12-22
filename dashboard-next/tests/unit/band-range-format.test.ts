/**
 * Band range formatting (07-10, LISTEN-04): the cited bands print in the unit a person expects, and no range
 * ever reads "0.1 to 0.8 kHz". Every range here that comes from the band table is read from it, not typed.
 */
import { describe, expect, it } from 'vitest';
import { BAND_TABLE, bandGapSentence, bandName, formatBandRange, playingLine } from '@/features/instrument';

describe('formatBandRange', () => {
  it('prints a range that ends under 1000 Hz in hertz', () => {
    expect(formatBandRange(50, 800)).toBe('50 to 800 Hz');
  });

  it('prints a range that starts at 1 kHz or above in kHz, dropping a trailing .0', () => {
    expect(formatBandRange(2000, 7000)).toBe('2 to 7 kHz');
  });

  it('prints a range that crosses 1 kHz with each edge in its own unit', () => {
    expect(formatBandRange(800, 2000)).toBe('800 Hz to 2 kHz');
  });

  it('keeps the Phase 4 kHz form byte for byte (a range that starts at 0 and ends above 1 kHz)', () => {
    expect(formatBandRange(0, 2700)).toBe('0 to 2.7 kHz');
    expect(formatBandRange(2700, 5300)).toBe('2.7 to 5.3 kHz');
    expect(formatBandRange(5333.33, 8000)).toBe('5.3 to 8 kHz');
  });

  it('never reads "0.1 to 0.8 kHz" for the table, the gap, or the lines built from them', () => {
    const texts = [
      ...BAND_TABLE.map((band) => formatBandRange(band.lowHz, band.highHz)),
      formatBandRange(BAND_TABLE[0]!.highHz, BAND_TABLE[1]!.lowHz),
      ...BAND_TABLE.map((band) => bandName(band.id)),
      playingLine(new Set([BAND_TABLE[0]!.id])),
      bandGapSentence(),
    ];
    for (const text of texts) {
      expect(text).not.toMatch(/0\.1 to 0\.8/);
      expect(text).not.toMatch(/\bkHz to \d+ Hz\b/);
    }
  });

  it('names a band as its label, a comma and its range', () => {
    expect(bandName('low')).toBe('Low, 50 to 800 Hz');
    expect(bandName('high')).toBe('High, 2 to 7 kHz');
  });
});
