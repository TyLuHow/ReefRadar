// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, within } from '@testing-library/react';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { STATUS_LABELS } from '@/features/ui';
import { compareAddedAnnouncement, compareRemovedAnnouncement } from '@/features/explore/compare';
import {
  HIDDEN_BY_FILTERS,
  NOT_RECORDED,
  clusterFooter,
  clusterLines,
  coordinateLine,
  datasetFilteredAnnouncement,
  datasetSitesLine,
  datasetSource,
  evidenceLine,
  filtersHide,
  notAvailableRows,
  overviewLines,
} from '@/features/explore/inspector-copy';
import { recordedSiteIds } from '@/features/explore/recordings';
import { useExploreStore } from '@/features/explore/store';
import { OverviewView } from '@/features/explore/views/OverviewView';
import { SiteView } from '@/features/explore/views/SiteView';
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

// ---- 06-08: SiteView, compare announcements, cluster copy -------------------

describe('compare announcements', () => {
  it('compareAddedAnnouncement names the id and the slot', () => {
    expect(compareAddedAnnouncement('ind_H1', 'A')).toBe('Added ind_H1 to compare as A.');
    expect(compareAddedAnnouncement('aus_D1', 'C')).toBe('Added aus_D1 to compare as C.');
  });

  it('compareRemovedAnnouncement names the id', () => {
    expect(compareRemovedAnnouncement('ind_H1')).toBe('Removed ind_H1 from compare.');
  });
});

describe('site and cluster copy', () => {
  it('coordinateLine writes 3 decimals with U+2212 for negatives', () => {
    expect(coordinateLine(-16.84732, 146.22907)).toBe('−16.847, 146.229');
    expect(coordinateLine(24.4468, -81.9276)).toBe('24.447, −81.928');
    expect(coordinateLine(0, 0)).toBe('0.000, 0.000');
  });

  it('coordinateLine does not sign a value that rounds to zero', () => {
    expect(coordinateLine(-0.0004, 0.0004)).toBe('0.000, 0.000');
  });

  it('evidenceLine reads the two roles', () => {
    expect(evidenceLine({ reference_role: 'acoustic_reference' })).toBe('Acoustic reference');
    expect(evidenceLine({ reference_role: 'location_only' })).toBe(
      'Location only: this site has no embedding, so it has no acoustic position and no nearest sites.',
    );
  });

  it('keeps the fixed strings', () => {
    expect(NOT_RECORDED).toBe('Not recorded');
    expect(HIDDEN_BY_FILTERS).toBe('This site is hidden by the current filters.');
  });

  it('clusterLines computes both lines from the members, names sorted', () => {
    const members = SITES.filter((site) => site.region === 'South Sulawesi');
    const lines = clusterLines({ sites: members });
    const acoustic = members.filter((site) => site.reference_role === 'acoustic_reference').length;
    const locationOnly = members.length - acoustic;
    expect(lines[0]).toBe(
      `${members.length} sites · ${acoustic} ${acoustic === 1 ? 'acoustic reference' : 'acoustic references'} · ${locationOnly} location only`,
    );
    const names = [...new Set(members.map((site) => site.dataset_name))].sort();
    expect(lines[1]).toBe(`Datasets: ${names.join(', ')}`);
  });

  it('clusterLines counts the filtered members when they are given, and says none when there are none', () => {
    const members = SITES.filter((site) => site.region === 'South Sulawesi');
    const kept = members.slice(0, 2);
    expect(clusterLines({ sites: members }, kept)[0]!.startsWith('2 sites · ')).toBe(true);
    expect(clusterLines({ sites: members }, [])).toEqual(['0 sites · 0 acoustic references · 0 location only', 'Datasets: none']);
    expect(clusterLines({ sites: members.slice(0, 1) })[0]!.startsWith('1 site · ')).toBe(true);
  });

  it('clusterFooter and filtersHide are computed, singular at one', () => {
    expect(clusterFooter(12, 21)).toBe('Showing 12 of 21 sites in this cluster');
    expect(clusterFooter(1, 1)).toBe('Showing 1 of 1 site in this cluster');
    expect(filtersHide(9)).toBe('Filters hide 9 sites.');
    expect(filtersHide(1)).toBe('Filters hide 1 site.');
  });
});

describe('SiteView', () => {
  let handle: ContractFetchHandle;
  let client: QueryClient;
  const RECORDED = recordedSiteIds();
  const acoustic = SITES.find((site) => site.reference_role === 'acoustic_reference' && site.status !== 'unknown' && !RECORDED.has(site.site_id))!;
  const locationOnly = SITES.find((site) => site.reference_role === 'location_only')!;
  const unknownSite = SITES.find((site) => site.status === 'unknown' && site.status_basis !== null)!;
  const noDoi = SITES.find((site) => site.doi === null)!;
  const withPeriod = SITES.find((site) => site.period !== null)!;
  const recorded = SITES.filter((site) => RECORDED.has(site.site_id));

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

  function renderSite(site: ContractSite, searchParams = '') {
    const onUrlUpdate = vi.fn();
    const Nuqs = withNuqsTestingAdapter({ searchParams, onUrlUpdate });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, createElement(Nuqs, null, children));
    const view = render(<SiteView site={site} sites={SITES} headingId="inspector-heading" />, { wrapper });
    return { ...view, onUrlUpdate };
  }

  it('fixture sanity: the picked sites exist', () => {
    for (const site of [acoustic, locationOnly, unknownSite, noDoi, withPeriod]) expect(site).toBeDefined();
    expect(recorded.length).toBeGreaterThan(3);
  });

  it('an acoustic site reads "Acoustic reference"', () => {
    renderSite(acoustic);
    expect(screen.getByText('Acoustic reference')).toBeInTheDocument();
    expect(screen.queryByText(/Location only: this site has no embedding/)).toBeNull();
  });

  it('a location-only site reads the long sentence with a dashed mark', () => {
    renderSite(locationOnly);
    const line = screen.getByText(evidenceLine(locationOnly));
    expect(line.closest('[data-testid="site-evidence"]')?.querySelector('[data-dashed-mark]')).not.toBeNull();
  });

  it('shows the label, its definition in quotes and who assigned it (a labelled site)', () => {
    renderSite(acoustic);
    expect(screen.getByText('REFERENCE LABEL')).toBeInTheDocument();
    expect(screen.getByText(acoustic.label_original!)).toBeInTheDocument();
    expect(screen.getByText(`“${acoustic.label_definition}”`)).toBeInTheDocument();
    // The line in the label block and the provenance chip beside it both say it.
    expect(screen.getAllByText(`Assigned by ${acoustic.label_assigned_by}`)).toHaveLength(2);
    expect(screen.getByRole('button', { name: `Assigned by ${acoustic.label_assigned_by}` })).toBeInTheDocument();
  });

  it('an unknown site shows its status basis where the label would be, and still says who assigned it', () => {
    renderSite(unknownSite);
    expect(screen.getByText(unknownSite.status_basis!)).toBeInTheDocument();
    expect(screen.getAllByText(`Assigned by ${unknownSite.label_assigned_by}`).length).toBeGreaterThanOrEqual(1);
  });

  it('shows label_note and period as notes', () => {
    renderSite(withPeriod);
    expect(screen.getByText(withPeriod.period!)).toBeInTheDocument();
    renderSite(locationOnly);
    expect(screen.getByText(locationOnly.label_note!)).toBeInTheDocument();
  });

  it('a null DOI reads "Not recorded" followed by its doi_note, with no link', () => {
    renderSite(noDoi);
    const source = screen.getByTestId('site-source');
    expect(within(source).getByText('Not recorded')).toBeInTheDocument();
    expect(within(source).getByText(noDoi.doi_note!)).toBeInTheDocument();
    expect(within(source).queryByRole('link', { name: /doi\.org/ })).toBeNull();
  });

  it('links a DOI on its own line through https://doi.org/ with rel noopener noreferrer', () => {
    renderSite(acoustic);
    const link = within(screen.getByTestId('site-source')).getByRole('link', { name: /doi\.org\// });
    expect(link.getAttribute('href')).toBe(`https://doi.org/${acoustic.doi}`);
    expect(link.getAttribute('rel')).toBe('noopener noreferrer');
  });

  it('writes the coordinates to 3 decimals and states the location precision', () => {
    renderSite(acoustic);
    const source = screen.getByTestId('site-source');
    expect(within(source).getByText(coordinateLine(acoustic.latitude, acoustic.longitude))).toBeInTheDocument();
    expect(within(source).getByText('Location precision: site')).toBeInTheDocument();
    expect(within(source).getByText(acoustic.location_label)).toBeInTheDocument();
  });

  it('wraps the id at underscores and never truncates', () => {
    renderSite(acoustic);
    const heading = screen.getByTestId('site-id');
    expect(heading.textContent).toBe(acoustic.site_id);
    expect(heading.querySelectorAll('wbr').length).toBe(acoustic.site_id.split('_').length - 1);
    expect(heading.className).not.toMatch(/truncate|ellipsis/);
  });

  it('lists what this contract lacks, from the coverage flags', async () => {
    renderSite(acoustic);
    const list = await screen.findByTestId('site-absent');
    const coverage = (readContractJson('contracts/bucket/contract/v1.json') as { coverage: Record<string, unknown> }).coverage;
    const absent = ['has_diel', 'has_effort', 'has_detections', 'has_pre_post_event'].filter((flag) => coverage[flag] === false);
    expect(within(list).getAllByRole('listitem')).toHaveLength(absent.length);
  });

  it('Add to compare is disabled with the reason for a site with no recording', () => {
    renderSite(acoustic);
    const button = screen.getByRole('button', { name: 'Add to compare' });
    expect(button).toBeDisabled();
    expect(screen.getByText('No recording for this site.')).toBeInTheDocument();
  });

  it('Add to compare adds a recorded site, announces its slot, and writes cmp', async () => {
    const site = recorded[0]!;
    const { onUrlUpdate } = renderSite(site);
    const button = screen.getByRole('button', { name: 'Add to compare' });
    expect(button).not.toBeDisabled();
    button.click();
    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.calls[0]![0].searchParams.get('cmp')).toBe(site.site_id);
    expect(useExploreStore.getState().announcement).toBe(compareAddedAnnouncement(site.site_id, 'A'));
  });

  it('with three in the set, Add to compare is disabled with the cap reason', () => {
    const [a, b, c, d] = recorded;
    renderSite(d!, `?cmp=${a!.site_id},${b!.site_id},${c!.site_id}`);
    expect(screen.getByRole('button', { name: 'Add to compare' })).toBeDisabled();
    expect(screen.getByText('Compare holds up to 3 recordings.')).toBeInTheDocument();
  });

  it('for a member the button reads "Remove from compare", removes it and announces', async () => {
    const [a, b] = recorded;
    const { onUrlUpdate } = renderSite(b!, `?cmp=${a!.site_id},${b!.site_id}`);
    const button = screen.getByRole('button', { name: 'Remove from compare' });
    expect(button).not.toBeDisabled();
    button.click();
    await vi.waitFor(() => expect(onUrlUpdate).toHaveBeenCalled());
    expect(onUrlUpdate.mock.calls[0]![0].searchParams.get('cmp')).toBe(a!.site_id);
    expect(useExploreStore.getState().announcement).toBe(compareRemovedAnnouncement(b!.site_id));
  });

  it('a site absent from the filtered set shows the hidden note with Clear filters', () => {
    renderSite(acoustic, `?status=${acoustic.status === 'healthy' ? 'degraded' : 'healthy'}`);
    expect(screen.getByText(HIDDEN_BY_FILTERS)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear filters' })).toBeInTheDocument();
  });

  it('a site that passes the filters shows no hidden note', () => {
    renderSite(acoustic, `?status=${acoustic.status}`);
    expect(screen.queryByText(HIDDEN_BY_FILTERS)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull();
  });

  it('offers Copy link to this site, Clear selection and Back to the place; no dead "Open site" link', () => {
    renderSite(acoustic);
    expect(screen.getByRole('button', { name: 'Copy link to this site' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Clear selection' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: `Back to ${acoustic.location_label}` })).toBeInTheDocument();
    expect(screen.queryByText(/Open site and sources/)).toBeNull();
  });

  it('Copy link writes the address to the clipboard and announces it', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
    renderSite(acoustic);
    screen.getByRole('button', { name: 'Copy link to this site' }).click();
    await vi.waitFor(() => expect(writeText).toHaveBeenCalledWith(window.location.href));
    await vi.waitFor(() => expect(useExploreStore.getState().announcement).toBe('Link copied.'));
  });
});
