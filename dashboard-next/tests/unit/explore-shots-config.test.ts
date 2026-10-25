// @vitest-environment node
/**
 * Guards the Playwright wiring of the Explore workspace screenshot suite (06-16, T-06-16-02): it lives in its own
 * project so a baseline regeneration can never touch the 33 legacy visual baselines or the fixtures baselines, and
 * the fixture-mocked e2e project never runs it.
 */
import * as fs from 'node:fs';
import * as path from 'node:path';
import { describe, expect, it } from 'vitest';
import config from '../../playwright.config';
import {
  EXPLORE_ALTERNATE_CELLS,
  EXPLORE_ALTERNATE_DIRECTIONS,
  EXPLORE_ALTERNATE_SHOTS,
  EXPLORE_ALTERNATE_WIDTHS,
  EXPLORE_ATLAS_SHOTS,
  EXPLORE_SHOT_WIDTHS,
  EXPLORE_SNAPSHOT_SUFFIX,
  EXPLORE_STATES,
  emptyFilter,
  expectedExploreBaselineFiles,
  type ShotSite,
} from '../e2e/support/explore-shots';
import { FIXTURE_STATE_MANIFEST } from '../../src/features/fixtures/state-manifest';

const EXPLORE_WORKSPACE_STATES: readonly string[] = FIXTURE_STATE_MANIFEST['explore-workspace'] ?? [];

type Project = NonNullable<typeof config.projects>[number];

function project(name: string): Project {
  const found = (config.projects ?? []).find((candidate) => candidate.name === name);
  if (found === undefined) throw new Error(`No Playwright project named ${name}`);
  return found;
}

/** Playwright matches a regexp against the absolute path of the file. */
function matches(pattern: unknown, file: string): boolean {
  const patterns = Array.isArray(pattern) ? pattern : [pattern];
  return patterns.some((candidate) => candidate instanceof RegExp && candidate.test(file));
}

const ROOT = 'C:/work/dashboard-next/tests/e2e';
const WINDOWS_ROOT = 'C:\\work\\dashboard-next\\tests\\e2e';
const EXPLORE_SPEC = `${ROOT}/explore-shots.spec.ts`;
const OTHERS = [
  'visual.spec.ts',
  'fixtures.spec.ts',
  'explore.spec.ts',
  'explore-url.spec.ts',
  'explore-a11y.spec.ts',
  'fixtures-explore.spec.ts',
];

const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: ShotSite[] }).sites;

describe('the explore-shots Playwright project', () => {
  const shots = project('explore-shots');

  it('matches explore-shots.spec.ts, with either path separator', () => {
    expect(matches(shots.testMatch, EXPLORE_SPEC)).toBe(true);
    expect(matches(shots.testMatch, `${WINDOWS_ROOT}\\explore-shots.spec.ts`)).toBe(true);
  });

  it('matches no other spec', () => {
    for (const other of OTHERS) expect(matches(shots.testMatch, `${ROOT}/${other}`), other).toBe(false);
  });

  it('has the fixtures-shots snapshot template and emulates reduced motion', () => {
    expect(shots.snapshotPathTemplate).toBe('{testDir}/{testFilePath}-snapshots/{arg}-{projectName}-{platform}{ext}');
    expect(shots.snapshotPathTemplate).toBe(project('fixtures-shots').snapshotPathTemplate);
    expect(shots.use?.reducedMotion).toBe('reduce');
  });

  it('uses a screenshot tolerance well under the 1 % of the legacy project', () => {
    const ratio = shots.expect?.toHaveScreenshot?.maxDiffPixelRatio;
    expect(ratio).toBeDefined();
    expect(ratio as number).toBeLessThanOrEqual(0.002);
    expect(shots.expect?.toHaveScreenshot?.animations).toBe('disabled');
  });
});

describe('the e2e project', () => {
  const e2e = project('e2e');

  it('ignores the explore screenshot spec, with either path separator', () => {
    expect(matches(e2e.testIgnore, EXPLORE_SPEC)).toBe(true);
    expect(matches(e2e.testIgnore, `${WINDOWS_ROOT}\\explore-shots.spec.ts`)).toBe(true);
  });

  it('still runs explore.spec.ts, the other explore gates and every fixtures gate', () => {
    const gates = [
      'explore.spec.ts',
      'explore-url.spec.ts',
      'explore-a11y.spec.ts',
      'explore-keyboard.spec.ts',
      'fixtures-route.spec.ts',
      'fixtures-explore.spec.ts',
      'fixtures-a11y.spec.ts',
      'fixtures-keyboard.spec.ts',
      'fixtures-state-manifest.spec.ts',
    ];
    for (const gate of gates) expect(matches(e2e.testIgnore, `${ROOT}/${gate}`), gate).toBe(false);
  });

  it('keeps every earlier exclusion', () => {
    for (const excluded of ['visual.spec.ts', 'x-live.spec.ts', 'gallery-parity.spec.ts', 'review.spec.ts', 'style-fingerprint.spec.ts', 'fixtures.spec.ts']) {
      expect(matches(e2e.testIgnore, `${ROOT}/${excluded}`), excluded).toBe(true);
    }
  });
});

describe('the other screenshot projects', () => {
  it('leave the legacy visual project unchanged: visual.spec.ts only, no project-level expect', () => {
    const visual = project('visual');
    expect(visual.testMatch).toEqual(/visual\.spec\.ts/);
    expect(matches(visual.testMatch, EXPLORE_SPEC)).toBe(false);
    expect(visual.use?.reducedMotion).toBeUndefined();
    expect(visual.expect).toBeUndefined();
    expect(config.expect?.toHaveScreenshot?.maxDiffPixelRatio).toBe(0.01);
  });

  it('keep fixtures-shots off the explore spec', () => {
    expect(matches(project('fixtures-shots').testMatch, EXPLORE_SPEC)).toBe(false);
  });
});

describe('the capture set', () => {
  it('captures the Atlas at the four review widths in five states', () => {
    expect(EXPLORE_SHOT_WIDTHS.map((width) => width.label)).toEqual(['1440', '1024', '768', '390']);
    expect(EXPLORE_STATES.map((state) => state.id)).toEqual(['place-selected', 'sound', 'table', 'cluster', 'empty']);
    expect(EXPLORE_ATLAS_SHOTS).toHaveLength(EXPLORE_STATES.length * EXPLORE_SHOT_WIDTHS.length);
  });

  it('captures the fixtures cells in Nocturne and Poster at 1440 and 390', () => {
    expect(EXPLORE_ALTERNATE_DIRECTIONS).toEqual(['nocturne', 'poster']);
    expect(EXPLORE_ALTERNATE_WIDTHS.map((width) => width.label)).toEqual(['1440', '390']);
    expect(EXPLORE_ALTERNATE_SHOTS).toHaveLength(
      EXPLORE_ALTERNATE_CELLS.length * EXPLORE_ALTERNATE_DIRECTIONS.length * EXPLORE_ALTERNATE_WIDTHS.length,
    );
  });

  it('only captures cells the explore-workspace section renders', () => {
    for (const cell of EXPLORE_ALTERNATE_CELLS) expect(EXPLORE_WORKSPACE_STATES, cell).toContain(cell);
    expect(EXPLORE_ALTERNATE_CELLS).toHaveLength(EXPLORE_WORKSPACE_STATES.length);
  });

  it('expects a unique -explore-shots-linux.png name per capture, states x widths + cells x directions x widths of them', () => {
    const files = expectedExploreBaselineFiles();
    expect(new Set(files).size).toBe(files.length);
    expect(files.every((file) => file.endsWith(EXPLORE_SNAPSHOT_SUFFIX))).toBe(true);
    expect(EXPLORE_SNAPSHOT_SUFFIX).toBe('-explore-shots-linux.png');
    expect(files).toHaveLength(
      EXPLORE_STATES.length * EXPLORE_SHOT_WIDTHS.length +
        EXPLORE_ALTERNATE_CELLS.length * EXPLORE_ALTERNATE_DIRECTIONS.length * EXPLORE_ALTERNATE_WIDTHS.length,
    );
  });

  it('never reuses a fixtures-shots baseline name', () => {
    for (const file of expectedExploreBaselineFiles()) expect(file.includes('-fixtures-shots-'), file).toBe(false);
  });
});

describe('the Atlas state URLs', () => {
  function query(id: string): URLSearchParams {
    const state = EXPLORE_STATES.find((candidate) => candidate.id === id);
    if (state === undefined) throw new Error(`No state ${id}`);
    const text = state.query(SITES);
    expect(text.startsWith('?')).toBe(true);
    return new URLSearchParams(text.slice(1));
  }

  it('give every state an explicit camera', () => {
    for (const state of EXPLORE_STATES) {
      const params = new URLSearchParams(state.query(SITES).slice(1));
      for (const key of ['lat', 'lng', 'z']) expect(Number.isFinite(Number(params.get(key))), `${state.id} ${key}`).toBe(true);
    }
  });

  it('select a contract site, the lens, the view and the cluster they are named for', () => {
    const siteIds = new Set(SITES.map((site) => site.site_id));
    expect(siteIds.has(query('place-selected').get('site') ?? '')).toBe(true);
    expect(query('sound').get('lens')).toBe('sound');
    expect(query('table').get('view')).toBe('table');
    expect(query('cluster').get('cluster')).toBe('south-sulawesi');
    expect(query('cluster').get('site')).toBeNull();
  });

  it('build an empty filter result that matches no site', () => {
    const params = query('empty');
    const datasets = (params.get('dataset') ?? '').split(',');
    const statuses = (params.get('status') ?? '').split(',');
    expect(datasets).toHaveLength(1);
    expect(statuses).toHaveLength(1);
    const hits = SITES.filter((site) => datasets.includes(site.dataset_id) && statuses.includes(site.status));
    expect(hits).toHaveLength(0);
    // Both halves are real contract values, so the sanitiser keeps them and the result is genuinely empty.
    expect(SITES.some((site) => site.dataset_id === datasets[0])).toBe(true);
    expect(SITES.some((site) => site.status === statuses[0])).toBe(true);
  });

  it('refuse to build an empty result from a contract that has none', () => {
    const full: ShotSite[] = [
      { site_id: 'a', region: 'R', dataset_id: 'd', status: 'healthy', latitude: 0, longitude: 0 },
    ];
    expect(() => emptyFilter(full)).toThrow();
  });
});
