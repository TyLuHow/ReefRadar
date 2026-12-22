// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { dbToLinear, formatGain, levelMatchGains } from '@/features/instrument';
import { ladderCandidateExcerpts, getExcerpt } from '@/lib/audio-manifest';

/**
 * One level target over the whole clip set (07-22, LISTEN-05; RESEARCH Pattern 2): gains are computed once
 * from the manifest's rms_dbfs, never typed here, and only ever attenuate. The sets are the default
 * three-clip deck (ind_H1, ind_D1, ind_R1) and the four ladder rungs (ind_D1, ind_N1, ind_R1, ind_H1).
 */

const TRIO = ['ind_H1_20220830_120000', 'ind_D1_20220830_120000', 'ind_R1_20220830_120000'].map((id) => getExcerpt(id));
const RUNGS = ladderCandidateExcerpts().filter((excerpt) => excerpt.excerpt_id.endsWith('_20220907_120000'));

const rms = (excerpts: readonly { rms_dbfs?: number }[]) => excerpts.map((excerpt) => excerpt.rms_dbfs as number);

describe.each([
  ['the default trio', TRIO, 3],
  ['the four ladder rungs', RUNGS, 4],
] as const)('level gains over %s', (_name, excerpts, count) => {
  const levels = rms(excerpts);
  const gains = levelMatchGains(levels);

  it('has one measured level per clip, all read from the manifest', () => {
    expect(excerpts).toHaveLength(count);
    for (const level of levels) expect(Number.isFinite(level)).toBe(true);
  });

  it('every gain is 0.0 or negative, so no clip is ever played louder than its original', () => {
    expect(gains).toHaveLength(count);
    for (const gain of gains) expect(gain <= 0).toBe(true);
    for (const gain of gains) expect(dbToLinear(gain)).toBeLessThanOrEqual(1);
  });

  it('the quietest clip is exactly 0.0 (never negative zero)', () => {
    const quietest = levels.indexOf(Math.min(...levels));
    expect(gains[quietest]).toBe(0);
    expect(Object.is(gains[quietest], -0)).toBe(false);
    expect(Math.max(...gains)).toBe(0);
  });

  it('lands every clip on the one target of the whole set', () => {
    // Every clip lands on the same level (within the 0.1 dB rounding), so a switch never changes loudness.
    const matched = levels.map((level, i) => level + gains[i]);
    for (const level of matched) expect(Math.abs(level - Math.min(...levels))).toBeLessThanOrEqual(0.05 + 1e-9);
  });

  it('is rounded to 0.1 dB', () => {
    for (const gain of gains) expect(Math.abs(gain * 10 - Math.round(gain * 10))).toBeLessThan(1e-9);
  });

  it('prints with a true minus sign and one decimal, "0.0" for zero', () => {
    gains.forEach((gain) => {
      const text = formatGain(gain);
      if (gain === 0) expect(text).toBe('0.0');
      else expect(text).toBe(`−${Math.abs(gain).toFixed(1)}`);
      expect(text).not.toContain('-');
    });
  });
});

describe('the final gain is the level gain times the mix gain', () => {
  it('multiplies, so a one-hot mix leaves exactly the level factor and silence stays silent', () => {
    const gains = levelMatchGains(rms(TRIO));
    const oneHot = [0, 1, 0];
    const finals = oneHot.map((mix, i) => mix * dbToLinear(gains[i]));
    expect(finals[0]).toBe(0);
    expect(finals[2]).toBe(0);
    expect(finals[1]).toBe(dbToLinear(gains[1]));
    expect(finals[1]).toBeLessThanOrEqual(1);
  });
});
