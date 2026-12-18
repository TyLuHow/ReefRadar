// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { deriveClusters } from '@/features/explore/derive';
import { CompareChips } from '@/features/explore/CompareChips';
import { MAX_COMPARE } from '@/features/explore/compare';
import { recordedSiteIds } from '@/features/explore/recordings';
import { NOT_RECORDED } from '@/features/explore/inspector-copy';
import { InspectorPanel } from '@/features/explore/InspectorPanel';
import { InspectorSheet } from '@/features/explore/InspectorSheet';
import { useExploreStore } from '@/features/explore/store';
import { ClusterView } from '@/features/explore/views/ClusterView';
import { SiteView } from '@/features/explore/views/SiteView';
import { PEEK_FAILED, PEEK_LOADING, showSitesButton } from '@/features/explore/workspace-copy';
import { STATUS_LABELS } from '@/features/ui';
import { installContractFetch, readContractJson, resetContractStore, setContractPin, type ContractFetchHandle } from './support/contract-fetch';

/**
 * Regressions from the Phase 6 verification and code review (quick task 261216-r61): what the Inspector says about a
 * site's role and label, and where focus goes when a control removes itself.
 */

const SITES = (readContractJson('contracts/bucket/v1/sites.json') as { sites: ContractSite[] }).sites;
/** A place that holds both roles: the case where a list that does not tell them apart misleads. */
const MIXED = deriveClusters(SITES).find((cluster) => new Set(cluster.sites.map((site) => site.reference_role)).size === 2)!;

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
  useExploreStore.setState({ announcement: '', notice: null, sheetSnap: 'peek' });
  vi.restoreAllMocks();
});

function show(ui: ReactNode, searchParams = '') {
  const Nuqs = withNuqsTestingAdapter({ searchParams, hasMemory: true });
  return render(createElement(QueryClientProvider, { client }, createElement(Nuqs, null, ui)));
}

describe('ClusterView: every row tells the two roles apart (ATLAS-04)', () => {
  it('a location-only row has the dashed mark and the words, an acoustic row has neither', () => {
    show(<ClusterView cluster={MIXED} filtered={SITES} />);
    const table = screen.getByRole('grid', { name: `Sites in ${MIXED.label}` });
    for (const site of MIXED.sites) {
      const row = within(table).getByRole('rowheader', { name: site.site_id }).closest('[role="row"]') as HTMLElement;
      const locationOnly = site.reference_role === 'location_only';
      expect(within(row).queryAllByText('Location only'), site.site_id).toHaveLength(locationOnly ? 1 : 0);
      expect(row.querySelectorAll('[data-dashed-mark]'), site.site_id).toHaveLength(locationOnly ? 1 : 0);
      expect(row, site.site_id).toHaveTextContent(STATUS_LABELS[site.status]);
    }
  });

  it('offers "Fly to" only where there is a map to move', () => {
    const name = `Fly to ${MIXED.label}`;
    const map = show(<ClusterView cluster={MIXED} filtered={SITES} />);
    expect(screen.getByRole('button', { name })).toBeInTheDocument();
    map.unmount();
    for (const search of ['?view=table', '?lens=sound']) {
      const view = show(<ClusterView cluster={MIXED} filtered={SITES} />, search);
      expect(screen.queryByRole('button', { name }), search).toBeNull();
      view.unmount();
    }
  });
});

describe('SiteView: the dataset label shows whenever the contract has one', () => {
  const labelled = SITES.filter((site) => site.status === 'unknown' && site.label_original !== null);

  it('an unknown-status site with a label shows the label, its definition and the basis', () => {
    expect(labelled.length).toBeGreaterThan(0);
    for (const site of labelled) {
      const view = show(<SiteView site={site} sites={SITES} />);
      expect(screen.getByText(site.label_original!)).toBeInTheDocument();
      expect(screen.getByText(`“${site.label_definition}”`)).toBeInTheDocument();
      expect(screen.getByText(site.status_basis!)).toBeInTheDocument();
      view.unmount();
    }
  });

  it('an unknown-status site without a label does not claim a label is missing', () => {
    const bare = SITES.find((site) => site.status === 'unknown' && site.label_original === null && site.status_basis !== null);
    expect(bare, 'the contract fixture holds an unlabelled unknown site with a basis').toBeDefined();
    show(<SiteView site={bare!} sites={SITES} />);
    expect(screen.getByText(bare!.status_basis!)).toBeInTheDocument();
    // The label line is a paragraph: "Not recorded" there would say the dataset omitted a label it never had.
    expect(screen.queryAllByText(NOT_RECORDED).filter((element) => element.tagName === 'P')).toHaveLength(0);
  });
});

describe('focus stays in the Inspector when a control removes itself', () => {
  const site = SITES[0]!;

  it('"Clear selection" by keyboard puts focus on the heading of the view that replaces it', async () => {
    const user = userEvent.setup();
    show(<InspectorPanel sites={SITES} />, `?site=${site.site_id}`);
    act(() => screen.getByRole('button', { name: 'Clear selection' }).focus());
    await user.keyboard('{Enter}');
    await vi.waitFor(() => expect(screen.queryByTestId('site-view')).toBeNull());
    expect(document.activeElement).not.toBe(document.body);
    expect(document.activeElement?.tagName).toBe('H2');
  });

  it('a selection made elsewhere does not pull focus into the Inspector', async () => {
    show(<InspectorPanel sites={SITES} />, `?site=${site.site_id}`);
    const clear = screen.getByRole('button', { name: 'Clear selection' });
    act(() => {
      clear.focus();
      clear.blur();
    });
    act(() => clear.click());
    await vi.waitFor(() => expect(screen.queryByTestId('site-view')).toBeNull());
    expect(document.body).toHaveFocus();
  });

  it('the sheet: "Open details" moves focus to the heading, Escape on Half to the handle', async () => {
    const user = userEvent.setup();
    show(<InspectorSheet id="sheet" sites={SITES} shown={SITES.length} />, `?site=${site.site_id}`);
    act(() => screen.getByRole('button', { name: 'Open details' }).focus());
    await user.keyboard('{Enter}');
    await vi.waitFor(() => expect(screen.getByTestId('site-id')).toHaveFocus());
    act(() => screen.getByRole('button', { name: 'Clear selection' }).focus());
    await user.keyboard('{Escape}');
    await vi.waitFor(() => expect(screen.getByRole('button', { name: 'Expand details' })).toHaveFocus());
    expect(useExploreStore.getState().sheetSnap).toBe('peek');
  });
});

describe('no false counts, and repeated announcements', () => {
  it('the Peek line gives no number until there is one', () => {
    const loading = show(<InspectorSheet id="sheet" sites={[]} shown={undefined} />);
    expect(screen.getByTestId('sheet-peek')).toHaveTextContent(PEEK_LOADING);
    loading.unmount();
    show(<InspectorSheet id="sheet" sites={[]} shown={undefined} failed />);
    expect(screen.getByTestId('sheet-peek')).toHaveTextContent(PEEK_FAILED);
    expect(showSitesButton(undefined)).toBe('Show sites');
    expect(showSitesButton(0)).toBe('Show 0 sites');
  });

  it('the same announcement twice is two announcements', () => {
    const { announce } = useExploreStore.getState();
    announce('Link copied.');
    const first = useExploreStore.getState().announceSeq;
    announce('Link copied.');
    expect(useExploreStore.getState()).toMatchObject({ announcement: 'Link copied.', announceSeq: first + 1 });
  });
});

describe('CompareChips: the URL before the contract has loaded', () => {
  it('shows only ids that have a recording, once each, up to the maximum', () => {
    const recorded = [...recordedSiteIds()].sort();
    const wanted = recorded.slice(0, MAX_COMPARE);
    const cmp = ['free text from a link', wanted[0]!, ...wanted, recorded[MAX_COMPARE]!];
    show(createElement(CompareChips, { sites: [] }), `?cmp=${cmp.map(encodeURIComponent).join(',')}`);
    const chips = within(screen.getByRole('list', { name: 'Recordings to compare' })).getAllByRole('listitem');
    expect(chips.map((chip) => chip.textContent)).toEqual(wanted.map((id, index) => `${'ABC'[index]} · ${id}`));
    expect(screen.queryByText(/free text/)).toBeNull();
  });

  it('shows nothing when no id has a recording', () => {
    show(createElement(CompareChips, { sites: [] }), '?cmp=nope,neither');
    expect(screen.queryByRole('list')).toBeNull();
  });
});
