import { describe, it, expect, vi, afterEach } from 'vitest';
import manifestJson from '@/data/audio-manifest.json';
import {
  getExcerpt,
  demoPair,
  excerptCaption,
  attributionLine,
  compareLocations,
  allExcerpts,
  ladderCandidateExcerpts,
} from '@/lib/audio-manifest';

describe('audio-manifest accessors (01-17, D-05/D-06/D-07)', () => {
  it('getExcerpt returns the matching excerpt and throws on unknown ids', () => {
    const excerpt = getExcerpt('ind_H1_20220830_120000');
    expect(excerpt.site_id).toBe('ind_H1');
    expect(excerpt.url_path).toBe('/audio/marrs/ind_H1_20220830_120000.wav');
    expect(() => getExcerpt('not-a-real-id')).toThrow(/Unknown audio excerpt id/);
  });

  it('exposes the manifest RMS level (dBFS) on an excerpt (04-13)', () => {
    const excerpt = getExcerpt('ind_H1_20220830_120000');
    expect(typeof excerpt.rms_dbfs).toBe('number');
    expect(excerpt.rms_dbfs).toBeCloseTo(-60.93, 2);
  });

  it('demoPair returns the ind_H1 vs ind_D1 healthy_vs_degraded story pair', () => {
    const pair = demoPair();
    expect(pair.a.excerpt_id).toBe('ind_H1_20220830_120000');
    expect(pair.b.excerpt_id).toBe('ind_D1_20220830_120000');
    expect(pair.a.site_id).toBe('ind_H1');
    expect(pair.b.site_id).toBe('ind_D1');
    // Same location, same recorder-clock time of day.
    expect(pair.a.time_of_day_recorder_clock).toBe(pair.b.time_of_day_recorder_clock);
    expect(pair.a.recorded_at_recorder_clock.slice(0, 10)).toBe(pair.b.recorded_at_recorder_clock.slice(0, 10));
  });

  it('excerptCaption states site, region, recorder-clock time and MARRS label with no fabricated claims', () => {
    const caption = excerptCaption(getExcerpt('ind_H1_20220830_120000'));
    expect(caption).toContain('ind_H1');
    expect(caption).toContain('2022-08-30');
    expect(caption).toContain('recorder clock, timezone unverified');
    expect(caption).toContain('assigned by MARRS');
    expect(caption).toContain("'Healthy (H)'");
  });

  it('attributionLine returns the canonical MARRS citation with DOI and licence', () => {
    const line = attributionLine();
    expect(line).toContain('Williams & Jones 2025');
    expect(line).toContain('10.5522/04/29958062');
    expect(line).toContain('CC BY 4.0');
  });

  it('compareLocations groups excerpts by site prefix with no invented states', () => {
    const locations = compareLocations();
    const ind = locations.find((l) => l.id === 'ind');
    expect(ind).toBeDefined();
    expect(ind!.available.sort()).toEqual(['degraded', 'healthy', 'restored_early', 'restored_mid'].sort());
    for (const status of ind!.available) {
      expect(ind!.excerpts[status].site_id.startsWith('ind_')).toBe(true);
    }
  });
});

describe('ladder-flagged excerpts (07-02)', () => {
  it('with the real manifest, allExcerpts() is the nine reference excerpts', () => {
    expect(allExcerpts()).toHaveLength(9);
    expect(allExcerpts().every((e) => e.surface === undefined)).toBe(true);
  });

  describe('with one ladder entry added to the nine committed ones', () => {
    const LADDER_ID = 'ind_D1_20220907_120000';

    afterEach(() => {
      vi.doUnmock('@/data/audio-manifest.json');
      vi.resetModules();
    });

    async function loadWithLadder() {
      const real = manifestJson as unknown as { excerpts: Record<string, unknown>[] };
      const base = real.excerpts.find((e) => e.excerpt_id === 'ind_D1_20220830_120000') as Record<string, unknown>;
      const ladder = {
        ...base,
        excerpt_id: LADDER_ID,
        surface: 'ladder',
        path: `dashboard-next/public/audio/ladder/${LADDER_ID}.wav`,
        url_path: `/audio/ladder/${LADDER_ID}.wav`,
      };
      const mocked = { ...real, excerpts: [...real.excerpts, ladder].sort((a, b) => String(a.excerpt_id).localeCompare(String(b.excerpt_id))) };
      vi.resetModules();
      vi.doMock('@/data/audio-manifest.json', () => ({ default: mocked }));
      return import('@/lib/audio-manifest');
    }

    it('allExcerpts() still has nine, ladderCandidateExcerpts() includes the ladder entry, getExcerpt resolves it', async () => {
      const mod = await loadWithLadder();
      expect(mod.allExcerpts()).toHaveLength(9);
      expect(mod.allExcerpts().map((e) => e.excerpt_id)).not.toContain(LADDER_ID);
      const candidates = mod.ladderCandidateExcerpts().map((e) => e.excerpt_id);
      expect(candidates).toContain(LADDER_ID);
      expect(candidates).toContain('ind_D1_20220830_120000');
      expect(mod.ladderCandidateExcerpts().every((e) => ['ind_D1', 'ind_N1', 'ind_R1', 'ind_H1'].includes(e.site_id))).toBe(true);
      expect(mod.getExcerpt(LADDER_ID).url_path).toBe(`/audio/ladder/${LADDER_ID}.wav`);
    });

    it('compareLocations() is unchanged: the degraded ind slot is still the reference excerpt', async () => {
      const mod = await loadWithLadder();
      const ind = mod.compareLocations().find((l) => l.id === 'ind');
      expect(ind!.excerpts.degraded.excerpt_id).toBe('ind_D1_20220830_120000');
      expect(mod.compareLocations()).toEqual(compareLocations());
    });
  });

  it('ladderCandidateExcerpts() with the real manifest holds the four rung sites at one shared recorded minute (07-06)', () => {
    const candidates = ladderCandidateExcerpts();
    expect(new Set(candidates.map((e) => e.site_id))).toEqual(new Set(['ind_D1', 'ind_H1', 'ind_N1', 'ind_R1']));
    // One excerpt per rung site at 2022-09-07 12:00:00 (ind_N1 is the committed reference clip, the
    // other three are the surface-flagged ladder clips); the 30 August reference clips stay candidates.
    const shared = candidates.filter((e) => e.recorded_at_recorder_clock === '2022-09-07T12:00:00');
    expect(shared.map((e) => e.site_id).sort()).toEqual(['ind_D1', 'ind_H1', 'ind_N1', 'ind_R1']);
    expect(shared.filter((e) => e.surface === 'ladder').map((e) => e.site_id).sort()).toEqual(['ind_D1', 'ind_H1', 'ind_R1']);
    expect(shared.find((e) => e.site_id === 'ind_N1')?.surface).toBeUndefined();
  });
});
