// @vitest-environment node
/**
 * Plan 06-18 guard: the committed /explore screenshot baselines are exactly the set the spec
 * (tests/e2e/explore-shots.spec.ts) captures, no more and no fewer.
 *
 * The expected names come from tests/e2e/support/explore-shots.ts, the same module the spec reads,
 * so the two cannot disagree. The test looks at file NAMES only: the baselines are stored in Git
 * LFS, and a checkout without `git lfs pull` holds small pointer files under the same names, which
 * must not break this test. Their pixels are compared by the CI visual job, not here.
 */
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import {
  EXPLORE_ALTERNATE_SHOTS,
  EXPLORE_ATLAS_SHOTS,
  EXPLORE_SNAPSHOT_SUFFIX,
  EXPLORE_STATES,
  EXPLORE_SHOT_WIDTHS,
  expectedExploreBaselineFiles,
} from '../e2e/support/explore-shots';

const SNAPSHOT_DIR = path.join(__dirname, '..', 'e2e', 'explore-shots.spec.ts-snapshots');

function committedFiles(): string[] {
  return fs.readdirSync(SNAPSHOT_DIR).sort();
}

describe('explore screenshot baselines', () => {
  const expected = expectedExploreBaselineFiles();

  it('expects every state at every width plus the alternate-direction set', () => {
    expect(EXPLORE_ATLAS_SHOTS).toHaveLength(EXPLORE_STATES.length * EXPLORE_SHOT_WIDTHS.length);
    expect(expected).toHaveLength(EXPLORE_ATLAS_SHOTS.length + EXPLORE_ALTERNATE_SHOTS.length);
    expect(new Set(expected).size).toBe(expected.length);
    for (const name of expected) expect(name.endsWith(EXPLORE_SNAPSHOT_SUFFIX)).toBe(true);
  });

  it('holds exactly the expected baseline files', () => {
    const present = committedFiles();
    const missing = expected.filter((name) => !present.includes(name));
    const unexpected = present.filter((name) => !expected.includes(name));
    expect({ missing, unexpected }).toEqual({ missing: [], unexpected: [] });
    expect(present).toEqual([...expected].sort());
  });

  it('holds nothing but .png baselines', () => {
    for (const name of committedFiles()) expect(name.endsWith('.png')).toBe(true);
  });
});
