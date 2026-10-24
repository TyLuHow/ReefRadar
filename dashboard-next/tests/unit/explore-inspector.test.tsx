// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { STATUS_LABELS } from '@/features/ui';
import {
  datasetFilteredAnnouncement,
  datasetSitesLine,
  datasetSource,
  notAvailableRows,
  overviewLines,
} from '@/features/explore/inspector-copy';
import { recordedSiteIds } from '@/features/explore/recordings';
import { useExploreStore } from '@/features/explore/store';
import { OverviewView } from '@/features/explore/views/OverviewView';
import { installContractFetch, readContractJson, resetContractStore, setContractPin, type ContractFetchHandle } from './support/contract-fetch';

/**
 * The Inspector's Overview and Dataset copy (06-06). Every count is computed from the committed
 * contracts/bucket/v1/sites.json, never typed here, so a regenerated contract changes the test with it.
 */

const SITES = (readContractJson('contracts/bucket/v1/sites.json') as { sites: ContractSite[] }).sites;
const NONE = { has_diel: false, has_effort: false, has_detections: false, has_pre_post_event: false } as const;

describe('overviewLines', () => {
  it('reads the three computed lines with plural forms', () => {
    expect(overviewLines({ acoustic: 48, locationOnly: 6, recorded: 12, datasets: 4, places: 9 })).toEqual([
      '48 acoustic references · 6 location only',
      '12 with a recording',
      '4 datasets · 9 places',
    ]);
  });

  it('uses the singular forms at 1', () => {
    expect(overviewLines({ acoustic: 1, locationOnly: 1, recorded: 1, datasets: 1, places: 1 })).toEqual([
      '1 acoustic reference · 1 location only',
      '1 with a recording',
      '1 dataset · 1 place',
    ]);
  });

  it('puts every number from its argument and none from a constant', () => {
    const lines = overviewLines({ acoustic: 7, locationOnly: 3, recorded: 5, datasets: 2, places: 8 });
    expect(lines.join(' ')).toBe('7 acoustic references · 3 location only 5 with a recording 2 datasets · 8 places');
  });
});

describe('notAvailableRows', () => {
  it('returns four rows in order when every flag is false, each naming the contract version', () => {
    const rows = notAvailableRows(NONE, 2);
    expect(rows.map((row) => row.text)).toEqual([
      'Day-and-night pattern: not available in contract v2',
      'Recording effort calendar: not available in contract v2',
      'Sound detections: not available in contract v2',
      'Before-and-after event recordings: not available in contract v2',
    ]);
  });

  it('drops the row of a flag that is true', () => {
    expect(notAvailableRows({ ...NONE, has_diel: true }, 2).map((row) => row.label)).not.toContain('Day-and-night pattern');
    expect(notAvailableRows({ has_diel: true, has_effort: true, has_detections: true, has_pre_post_event: true }, 2)).toEqual([]);
  });

  it('takes the version from its argument', () => {
    expect(notAvailableRows(NONE, 7)[0]?.text).toBe('Day-and-night pattern: not available in contract v7');
  });
});

describe('dataset copy', () => {
  it('datasetSitesLine counts sites, singular for one', () => {
    expect(datasetSitesLine(45)).toBe('45 sites in this contract');
    expect(datasetSitesLine(1)).toBe('1 site in this contract');
  });

  it('datasetFilteredAnnouncement names the dataset and the count', () => {
    expect(datasetFilteredAnnouncement('MARRS', 45)).toBe('Filtered to MARRS: 45 sites.');
    expect(datasetFilteredAnnouncement('MARRS', 1)).toBe('Filtered to MARRS: 1 site.');
  });

  it('datasetSource counts a dataset from the contract and takes its citation record when it has one', () => {
    const marrs = SITES.filter((site) => site.dataset_id === 'marrs');
    const source = datasetSource(SITES, 'marrs');
    expect(source?.siteCount).toBe(marrs.length);
    expect(source?.name).toBe(marrs[0]?.dataset_name);
    expect(source?.doi).toBe(marrs[0]?.doi);
    expect(source?.citation).not.toBeNull();
    expect(source?.citation).not.toMatch(/https?:\/\//);
  });

  it('datasetSource reads a dataset with no DOI as null and keeps the contract reason', () => {
    const noDoi = SITES.find((site) => site.doi === null);
    expect(noDoi).toBeDefined();
    const source = datasetSource(SITES, noDoi!.dataset_id);
    expect(source?.doi).toBeNull();
    expect(source?.doiNote).toBe(noDoi!.doi_note);
  });

  it('datasetSource is undefined for an id no site carries', () => {
    expect(datasetSource(SITES, 'not-a-dataset')).toBeUndefined();
  });
});

describe('OverviewView', () => {
  let handle: ContractFetchHandle;
  let client: QueryClient;

  beforeEach(() => {
    handle = installContractFetch({ latest: 1 });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    setContractPin({ kind: 'unpinned' });
  });
  afterEach(() => {
    handle.restore();
    client.clear();
    resetContractStore();
    useExploreStore.setState({ announcement: '', notice: null });
    vi.restoreAllMocks();
  });

  function renderOverview(onOpenDataset: (id: string) => void = () => {}) {
    const Nuqs = withNuqsTestingAdapter();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, createElement(Nuqs, null, children));
    return render(<OverviewView headingId="inspector-heading" onOpenDataset={onOpenDataset} />, { wrapper });
  }

  it('shows the Stat equal to the contract site count and the computed lines', async () => {
    const { container } = renderOverview();
    await screen.findByText('sites');
    expect(container.querySelector('.font-numeral')?.textContent).toBe(String(SITES.length));

    const recorded = recordedSiteIds();
    const acoustic = SITES.filter((site) => site.reference_role === 'acoustic_reference').length;
    const locationOnly = SITES.filter((site) => site.reference_role === 'location_only').length;
    const expected = overviewLines({
      acoustic,
      locationOnly,
      recorded: SITES.filter((site) => recorded.has(site.site_id)).length,
      datasets: new Set(SITES.map((site) => site.dataset_id)).size,
      places: new Set(SITES.map((site) => site.region)).size,
    });
    for (const line of expected) expect(screen.getByText(line)).toBeInTheDocument();
  });

  it('lists one Datasets row per distinct dataset id, each opening its dataset', async () => {
    const onOpen = vi.fn();
    renderOverview(onOpen);
    const list = await screen.findByTestId('overview-datasets');
    const ids = [...new Set(SITES.map((site) => site.dataset_id))];
    expect(within(list).getAllByRole('listitem')).toHaveLength(ids.length);
    for (const id of ids) {
      const name = SITES.find((site) => site.dataset_id === id)!.dataset_name;
      expect(within(list).getByRole('button', { name })).toBeInTheDocument();
    }
    within(list).getByRole('button', { name: SITES[0]!.dataset_name }).click();
    expect(onOpen).toHaveBeenCalledWith(SITES[0]!.dataset_id);
  });

  it('links each DOI through https://doi.org/ and shows "Not recorded" when a dataset has none', async () => {
    renderOverview();
    const list = await screen.findByTestId('overview-datasets');
    for (const link of within(list).getAllByRole('link')) {
      expect(link.getAttribute('href')).toMatch(/^https:\/\//);
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
    }
    expect(within(list).getAllByRole('link', { name: /doi\.org\// }).length).toBe(
      new Set(SITES.filter((site) => site.doi !== null).map((site) => site.dataset_id)).size,
    );
    if (SITES.some((site) => site.doi === null)) expect(within(list).getByText('Not recorded')).toBeInTheDocument();
  });

  it('draws a static StatusBand whose segments are the status counts of the contract', async () => {
    renderOverview();
    const band = await screen.findByRole('group', { name: 'Sites by habitat status' });
    for (const status of Object.keys(STATUS_LABELS) as (keyof typeof STATUS_LABELS)[]) {
      const n = SITES.filter((site) => site.status === status).length;
      if (n === 0) continue;
      expect(within(band).getByRole('img', { name: `${STATUS_LABELS[status]}: ${n} ${n === 1 ? 'site' : 'sites'}` })).toBeInTheDocument();
    }
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('lists the coverage flags that are false under "NOT IN THIS CONTRACT VERSION"', async () => {
    renderOverview();
    const list = await screen.findByTestId('overview-absent');
    expect(screen.getByText('NOT IN THIS CONTRACT VERSION')).toBeInTheDocument();
    const coverage = (readContractJson('contracts/bucket/contract/v1.json') as { coverage: Record<string, unknown> }).coverage;
    const absent = ['has_diel', 'has_effort', 'has_detections', 'has_pre_post_event'].filter((flag) => coverage[flag] === false);
    expect(within(list).getAllByRole('listitem')).toHaveLength(absent.length);
    for (const item of within(list).getAllByRole('listitem')) expect(item.textContent).toMatch(/: not available in contract v1$/);
  });

  it('shows the prompt and the inline notice from the URL cleanup', async () => {
    useExploreStore.setState({ notice: 'No site with the id “nope” in contract v1.' });
    renderOverview();
    expect(await screen.findByText('Select a site or a cluster.')).toBeInTheDocument();
    expect(screen.getByTestId('inspector-notice').textContent).toBe('No site with the id “nope” in contract v1.');
  });

  it('shows "Loading site details…" before the contract arrives', () => {
    renderOverview();
    expect(screen.getByText('Loading site details…')).toBeInTheDocument();
  });

  it('shows the error state with Retry when the sites artifact fails its integrity check', async () => {
    handle.mutate('v1/sites.json', (bytes) => {
      const copy = new Uint8Array(bytes);
      copy[copy.length - 2] = copy[copy.length - 2]! ^ 1;
      return copy;
    });
    renderOverview();
    expect(await screen.findByText('Site details could not be loaded.')).toBeInTheDocument();
    expect(screen.getByText('Check your connection, then try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
    expect(screen.queryByText('Select a site or a cluster.')).toBeNull();
  });
});
