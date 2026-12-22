import { test, expect } from '@playwright/test';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { expectNoUnhandledApiCalls } from './support/mock-api';
import { exploreMapState, openExplore, searchParam } from './support/explore';

/**
 * The Inspector's Overview and Dataset views (06-06). With nothing selected the Inspector shows counts
 * computed from the contract, the datasets with their licences and DOIs, and what this contract version
 * does not hold; a dataset opens its sources and filters the map in one press.
 *
 * Every number is computed from contracts/bucket/v1/sites.json (the default pointer fixture the specs
 * run against) and every DOI from src/data/citations.json, never typed here.
 */

test.afterEach(({ page }) => {
  expectNoUnhandledApiCalls(page);
});

interface SiteRow {
  site_id: string;
  dataset_id: string;
  dataset_name: string;
  region: string;
  location_label: string;
  status: string;
  reference_role: 'acoustic_reference' | 'location_only';
  licence: string;
  doi: string | null;
}

// tests/e2e -> tests -> dashboard-next -> repo root
const ROOT = path.join(__dirname, '..', '..', '..');
const SITES = (JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'bucket', 'v1', 'sites.json'), 'utf8')) as { sites: SiteRow[] })
  .sites;
const CITATIONS = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'citations.json'), 'utf8')) as {
    citations: Record<string, { doi: string | null }>;
  }
).citations;

const AUDIO = JSON.parse(fs.readFileSync(path.join(__dirname, '..', '..', 'src', 'data', 'audio-manifest.json'), 'utf8')) as {
  excerpts: { site_id: string }[];
};

const GROUPED = new Intl.NumberFormat('en');
const DATASET_IDS = [...new Set(SITES.map((site) => site.dataset_id))];
/** The dataset the test opens: MARRS, which is also a citations key with a DOI. */
const TARGET_ID = 'marrs';
const TARGET_SITES = SITES.filter((site) => site.dataset_id === TARGET_ID);
const TARGET_NAME = TARGET_SITES[0]!.dataset_name;
const TARGET_DOI = CITATIONS[TARGET_ID]!.doi!;
const DOI_TEXT = new RegExp(`doi\\.org/${TARGET_DOI.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')}`);

const COVERAGE = (
  JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'bucket', 'contract', 'v1.json'), 'utf8')) as { coverage: Record<string, unknown> }
).coverage;
const ABSENT_FLAGS = ['has_diel', 'has_effort', 'has_detections', 'has_pre_post_event'].filter((flag) => COVERAGE[flag] === false);

test.describe('inspector overview and dataset view', () => {
  test('the overview states what this contract lacks and keeps a labelled, focusable region', async ({ page }) => {
    await openExplore(page);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const region = inspector.getByRole('region', { name: 'Inspector' });
    await expect(region).toHaveAttribute('tabindex', '0');

    await expect(inspector.getByRole('group', { name: 'Sites by habitat status' })).toBeVisible();
    await expect(inspector.getByText('NOT IN THIS CONTRACT VERSION')).toBeVisible();
    const absent = inspector.getByTestId('overview-absent').locator('li');
    await expect(absent).toHaveCount(ABSENT_FLAGS.length);
    for (const item of await absent.all()) await expect(item).toHaveText(/: not available in contract v1$/);
  });

  test('overview and dataset view', async ({ page }) => {
    await openExplore(page);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });

    // Overview: the Stat is the site count of the contract, the lines are computed from it.
    const overview = inspector.getByTestId('overview-view');
    await expect(overview.locator('.font-numeral')).toHaveText(GROUPED.format(SITES.length));
    await expect(overview).toContainText('sites');
    const acoustic = SITES.filter((site) => site.reference_role === 'acoustic_reference').length;
    const locationOnly = SITES.filter((site) => site.reference_role === 'location_only').length;
    const places = new Set(SITES.map((site) => site.region)).size;
    const lines = overview.getByTestId('overview-lines');
    await expect(lines).toContainText(`${acoustic} acoustic ${acoustic === 1 ? 'reference' : 'references'} · ${locationOnly} location only`);
    await expect(lines).toContainText(`${DATASET_IDS.length} datasets · ${places} places`);

    // The Datasets list has one row per dataset, each with its own-line DOI link.
    await expect(overview.getByTestId('overview-datasets').locator('li')).toHaveCount(DATASET_IDS.length);
    await expect(overview.getByTestId('overview-datasets').getByRole('link', { name: DOI_TEXT })).toBeVisible();
    await expect(inspector.getByText('Select a site or a cluster.')).toBeVisible();

    // Open the dataset: eyebrow, name, DOI link, computed site count.
    await inspector.getByRole('button', { name: TARGET_NAME }).click();
    const view = inspector.getByTestId('dataset-view');
    await expect(view).toContainText('DATASET');
    await expect(view.getByTestId('dataset-name')).toHaveText(TARGET_NAME);
    const doiLink = view.getByRole('link', { name: DOI_TEXT });
    await expect(doiLink).toHaveAttribute('href', `https://doi.org/${TARGET_DOI}`);
    await expect(doiLink).toHaveAttribute('rel', 'noopener noreferrer');
    await expect(view.getByTestId('dataset-sites')).toHaveText(`${TARGET_SITES.length} sites in this contract`);

    // One press filters the map to this dataset, writes the URL and announces it.
    await view.getByRole('button', { name: 'Filter to this dataset' }).click();
    await expect.poll(() => searchParam(page, 'dataset')).toBe(TARGET_ID);
    await expect(page.getByRole('status').filter({ hasText: 'Filtered to' })).toHaveText(
      `Filtered to ${TARGET_NAME}: ${TARGET_SITES.length} sites.`,
    );

    // Back to the overview, which now counts the filtered sites.
    await view.getByRole('button', { name: 'Back to overview' }).click();
    await expect(inspector.getByTestId('overview-view')).toBeVisible();
    await expect(inspector.getByTestId('overview-view').locator('.font-numeral')).toHaveText(GROUPED.format(TARGET_SITES.length));
    await expect(inspector.getByText('Select a site or a cluster.')).toBeVisible();
  });
});

// ---- 06-08: the Cluster and Site views --------------------------------------

/** The URL id of a place cluster: the contract region, slugged as the app does (src/features/explore/ids.ts). */
function slugOf(region: string): string {
  return region
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const byId = (a: { site_id: string }, b: { site_id: string }) => (a.site_id < b.site_id ? -1 : a.site_id > b.site_id ? 1 : 0);

test.describe('cluster view and hierarchy', () => {
  test('cluster view and hierarchy', async ({ page }) => {
    const slug = 'florida-keys';
    const members = SITES.filter((site) => slugOf(site.region) === slug).sort(byId);
    expect(members.length).toBeGreaterThan(1);
    const place = members[0]!.location_label;
    const first = members[0]!.site_id;

    await openExplore(page, `?cluster=${slug}`);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const view = inspector.getByTestId('cluster-view');
    await expect(view.getByText('CLUSTER', { exact: true })).toBeVisible();
    await expect(view.getByTestId('cluster-name')).toHaveText(place);

    // The mini-table has one row per site of the cluster (plus the header row), in site-id order.
    const table = view.getByRole('grid', { name: `Sites in ${place}` });
    await expect(table.getByRole('row')).toHaveCount(members.length + 1);
    await expect(table.getByRole('row').nth(1)).toContainText(first);

    // Enter on a row selects that site: site= is set and cluster= is cleared.
    await table.getByRole('row').nth(1).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => searchParam(page, 'site')).toBe(first);
    expect(searchParam(page, 'cluster')).toBeNull();
    await expect(inspector.getByTestId('site-id')).toHaveText(first);

    // Back to {Place} selects the cluster again.
    await inspector.getByRole('button', { name: `Back to ${place}` }).click();
    await expect.poll(() => searchParam(page, 'cluster')).toBe(slug);
    expect(searchParam(page, 'site')).toBeNull();
    await expect(inspector.getByTestId('cluster-view')).toBeVisible();
  });

  test('cluster add-to-compare and footer', async ({ page }) => {
    const slug = 'south-sulawesi';
    const members = SITES.filter((site) => slugOf(site.region) === slug).sort(byId);
    const recorded = new Set(AUDIO.excerpts.map((excerpt) => excerpt.site_id));
    const withClip = members.find((site) => recorded.has(site.site_id))!;
    const withoutClip = members.find((site) => !recorded.has(site.site_id))!;
    expect(withClip).toBeDefined();
    expect(withoutClip).toBeDefined();
    // A status filter that hides some of the cluster's sites; the hidden count is computed here.
    const keep = withClip.status;
    const hidden = members.filter((site) => site.status !== keep).length;
    expect(hidden).toBeGreaterThan(0);

    await openExplore(page, `?cluster=${slug}`);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const view = inspector.getByTestId('cluster-view');

    // Counts under the place name are computed from the contract.
    const acoustic = members.filter((site) => site.reference_role === 'acoustic_reference').length;
    await expect(view.getByTestId('cluster-lines')).toContainText(
      `${members.length} sites · ${acoustic} ${acoustic === 1 ? 'acoustic reference' : 'acoustic references'} · ${members.length - acoustic} location only`,
    );
    await expect(view.getByTestId('cluster-footer')).toHaveText(`Showing ${members.length} of ${members.length} sites in this cluster`);
    await expect(view.getByRole('button', { name: `Fly to ${members[0]!.location_label}` })).toBeVisible();

    // A site without a clip cannot join, and says why.
    const blocked = view.getByRole('button', { name: `Add ${withoutClip.site_id} to compare` });
    await expect(blocked).toBeDisabled();
    await expect(view.getByRole('row', { name: withoutClip.site_id })).toContainText('No recording for this site.');

    // A site with a clip joins as A, the URL records it and it is announced.
    await view.getByRole('button', { name: `Add ${withClip.site_id} to compare` }).click();
    await expect.poll(() => searchParam(page, 'cmp')).toBe(withClip.site_id);
    await expect(page.getByRole('status').filter({ hasText: 'Added' })).toHaveText(`Added ${withClip.site_id} to compare as A.`);
    expect(searchParam(page, 'cluster')).toBe(slug);
    await expect(view.getByRole('button', { name: `Remove ${withClip.site_id} from compare` })).toBeVisible();

    // Filters that hide members: the footer says how many, and Clear filters brings them back.
    await page.goto(`/explore/?cluster=${slug}&status=${keep}`, { waitUntil: 'load' });
    const shown = members.length - hidden;
    await expect(view.getByTestId('cluster-footer')).toContainText(`Showing ${shown} of ${members.length} sites in this cluster`);
    await expect(view.getByTestId('cluster-footer')).toContainText(`Filters hide ${hidden} ${hidden === 1 ? 'site' : 'sites'}.`);
    await view.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => searchParam(page, 'status')).toBeNull();
    await expect(view.getByTestId('cluster-footer')).toHaveText(`Showing ${members.length} of ${members.length} sites in this cluster`);
  });
});

// ---- 06-10: the nearest-sites section ---------------------------------------

const NEAREST = (
  JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'fixtures', 'nearest-reference.json'), 'utf8')) as { top5: Record<string, string[]> }
).top5;
const EMBEDDINGS = (
  JSON.parse(fs.readFileSync(path.join(ROOT, 'contracts', 'bucket', 'contract', 'v1.json'), 'utf8')) as {
    artifacts: { embeddings: { count: number; dim: number } };
  }
).artifacts.embeddings;
const SITE_BY_ID = new Map(SITES.map((site) => [site.site_id, site]));

test.describe('nearest sites', () => {
  test('nearest sites', async ({ page }) => {
    await openExplore(page, '?site=ind_H1');
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const section = inspector.getByTestId('site-nearest');
    await expect(section.getByText('NEAREST SITES', { exact: true })).toBeVisible();

    // Five rows, in the numpy float64 order, never the site itself.
    const rows = section.getByRole('button');
    await expect(rows).toHaveCount(5);
    const ids = await rows.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-site-id')));
    expect(ids).toEqual(NEAREST['ind_H1']);
    expect(ids).not.toContain('ind_H1');

    // Each row prints the rank, the id, and the dataset and place; there is no score anywhere.
    for (const [index, id] of ids.entries()) {
      const neighbour = SITE_BY_ID.get(id!)!;
      await expect(rows.nth(index)).toContainText(String(index + 1));
      await expect(rows.nth(index)).toContainText(id!);
      await expect(rows.nth(index)).toContainText(`${neighbour.dataset_name} · ${neighbour.location_label}`);
      const box = await rows.nth(index).boundingBox();
      expect(box!.height).toBeGreaterThanOrEqual(44);
    }
    await expect(section).toContainText(
      `By SurfPerch embedding, all ${EMBEDDINGS.dim} dimensions, cosine similarity. Rank among ${EMBEDDINGS.count - 1} other reference sites.`,
    );
    await expect(section).toContainText(
      'Close in the embedding does not mean the reefs are in similar condition; datasets, places and recording dates differ.',
    );
    expect(await section.innerText()).not.toMatch(/%|score|match/i);

    // Pressing the first row selects that site (a site= push) and focus stays on the row position.
    await rows.first().click();
    await expect.poll(() => searchParam(page, 'site')).toBe(ids[0]);
    await expect(inspector.getByTestId('site-id')).toHaveText(ids[0]!);
    await expect(inspector.getByTestId('site-nearest').getByRole('button').first()).toBeFocused();
    const next = await inspector
      .getByTestId('site-nearest')
      .getByRole('button')
      .evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-site-id')));
    expect(next).toEqual(NEAREST[ids[0]!]);
  });

  test('nearest: location-only site', async ({ page }) => {
    // A location-only site has no embedding and no list.
    const locationOnly = SITES.find((site) => site.reference_role === 'location_only')!;
    await openExplore(page, `?site=${locationOnly.site_id}`);
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    await expect(inspector.getByTestId('site-nearest')).toContainText('Nearest sites are not available: this site has no embedding.');
    await expect(inspector.getByTestId('nearest-list')).toHaveCount(0);
  });

  test('nearest: low-zoom fly-in', async ({ page }) => {
    // Below zoom 6, selecting from the list flies the map to zoom 7.
    await openExplore(page, '?site=ind_H1&lat=0&lng=0&z=2');
    const first = page.getByRole('complementary', { name: 'Inspector' }).getByTestId('site-nearest').getByRole('button').first();
    await expect(first).toBeVisible();
    expect((await exploreMapState(page)).zoom).toBeLessThan(6);
    await first.click();
    await expect.poll(async () => Math.abs((await exploreMapState(page)).zoom - 7), { timeout: 10_000 }).toBeLessThan(0.1);
  });
});

// ---- 07-03: region sound sources in the site view -----------------------------

test.describe('region sound sources', () => {
  test('selecting ind_H1 shows the cited South Sulawesi sound sources by band', async ({ page }) => {
    await openExplore(page, '?site=ind_H1');
    const inspector = page.getByRole('complementary', { name: 'Inspector' });
    const notes = inspector.getByTestId('region-notes');
    await expect(notes.getByText('Sound sources reported for reefs in this region')).toBeVisible();
    await expect(notes.getByTestId('region-places')).toContainText('Badi and Bontosua');

    // The attribution lead opens every note, and the bands come Low then High.
    const leads = notes.getByText('In published studies of reefs in this region, sound in this band has been attributed to', { exact: false });
    expect(await leads.count()).toBeGreaterThan(1);
    const bandHeadings = await notes.getByRole('heading', { name: /^(Low|High), / }).allTextContents();
    expect(bandHeadings).toEqual(['Low, 50 to 800 Hz', 'High, 2 to 7 kHz']);

    // The band paper's DOI is a real, safe link.
    const link = notes.locator('a[href$="10.1111/1365-2664.14089"]').first();
    await expect(link).toHaveAttribute('href', 'https://doi.org/10.1111/1365-2664.14089');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    // The preprint carries its label, and the section ends with the cannot-show line.
    await expect(notes).toContainText('preprint, not peer reviewed');
    await expect(notes.getByTestId('region-cannot-show')).toHaveText('The recording itself cannot show which animal made a sound.');
    const last = await notes.evaluate((node) => (node.lastElementChild as HTMLElement).dataset.testid);
    expect(last).toBe('region-cannot-show');
  });
});
