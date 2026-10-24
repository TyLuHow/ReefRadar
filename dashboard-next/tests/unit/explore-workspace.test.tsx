// @vitest-environment jsdom
import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { STATUS_LABELS } from '@/features/ui';
import { AtlasHeader } from '@/features/explore/AtlasHeader';
import { useExploreStore } from '@/features/explore/store';
import {
  LINK_COPIED,
  LINK_COPY_FAILED,
  clusterAnnouncement,
  countLine,
  pluralSites,
  selectionAnnouncement,
} from '@/features/explore/workspace-copy';

/**
 * The explore workspace's copy helpers, transient store and Atlas header (06-03). Counts and site
 * fields come from contracts/bucket/v1/sites.json, never typed here.
 */

// tests/unit -> tests -> dashboard-next -> repo root
const SITES_FILE = path.join(__dirname, '..', '..', '..', 'contracts', 'bucket', 'v1', 'sites.json');
const SITES = (JSON.parse(fs.readFileSync(SITES_FILE, 'utf8')) as { sites: ContractSite[] }).sites;
const TOTAL = SITES.length;

afterEach(() => {
  vi.useRealTimers();
  useExploreStore.setState({ announcement: '', notice: null });
});

describe('workspace copy', () => {
  it('countLine reads "{n} sites" and the singular "1 site"', () => {
    expect(countLine(TOTAL, TOTAL, false)).toBe(`${TOTAL} sites`);
    expect(countLine(1, 1, false)).toBe('1 site');
    expect(pluralSites(0)).toBe('0 sites');
    expect(pluralSites(1)).toBe('1 site');
  });

  it('countLine reads "{k} of {n} sites" once a filter is active', () => {
    expect(countLine(3, TOTAL, true)).toBe(`3 of ${TOTAL} sites`);
  });

  it('selectionAnnouncement names the id, the status word and the dataset', () => {
    const site = SITES[0]!;
    expect(selectionAnnouncement(site)).toBe(
      `Selected ${site.site_id}, ${STATUS_LABELS[site.status]}, ${site.dataset_name}. Inspector updated.`,
    );
  });

  it('clusterAnnouncement counts the sites, singular for one', () => {
    expect(clusterAnnouncement('South Sulawesi', 4)).toBe('Selected cluster South Sulawesi, 4 sites.');
    expect(clusterAnnouncement('Society Islands', 1)).toBe('Selected cluster Society Islands, 1 site.');
  });

  it('keeps the two link messages as written in the spec', () => {
    expect(LINK_COPIED).toBe('Link copied.');
    expect(LINK_COPY_FAILED).toBe('Link could not be copied. Copy it from the address bar.');
  });
});

describe('explore store', () => {
  it('announce replaces the current announcement', () => {
    useExploreStore.getState().announce('first');
    useExploreStore.getState().announce('second');
    expect(useExploreStore.getState().announcement).toBe('second');
  });

  it('setNotice sets and clears the notice', () => {
    useExploreStore.getState().setNotice('No site with the id “x”.');
    expect(useExploreStore.getState().notice).toBe('No site with the id “x”.');
    useExploreStore.getState().setNotice(null);
    expect(useExploreStore.getState().notice).toBeNull();
  });

  it('requestCamera increments the sequence number on every request, even for the same request', () => {
    const request = { kind: 'zoom-by', delta: 1 } as const;
    useExploreStore.getState().requestCamera(request);
    const first = useExploreStore.getState().cameraRequest?.seq;
    useExploreStore.getState().requestCamera(request);
    const second = useExploreStore.getState().cameraRequest?.seq;
    expect(first).toBeDefined();
    expect(second).toBe((first ?? 0) + 1);
    expect(useExploreStore.getState().cameraRequest).toMatchObject({ kind: 'zoom-by', delta: 1 });
  });

  it('holds hover, sheet and filter-sheet state', () => {
    const store = useExploreStore.getState();
    store.setHovered('x');
    store.setSheetSnap('half');
    store.markSheetOpened();
    store.setFiltersOpen(true);
    const now = useExploreStore.getState();
    expect([now.hoveredId, now.sheetSnap, now.sheetOpenedOnce, now.filtersOpen]).toEqual(['x', 'half', true, true]);
    store.setHovered(null);
    store.setSheetSnap('peek');
    store.setFiltersOpen(false);
  });
});

describe('AtlasHeader', () => {
  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
  });

  function renderHeader() {
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<AtlasHeader shown={TOTAL} total={TOTAL} filtered={false} />, { wrapper: withNuqsTestingAdapter() });
    return user;
  }

  function stubClipboard(writeText: (text: string) => Promise<void>) {
    Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true });
  }

  it('shows the site count in a polite live region', () => {
    renderHeader();
    const count = screen.getByText(`${TOTAL} sites`);
    expect(count.closest('[aria-live="polite"]')).not.toBeNull();
  });

  it('is a plain group of controls, not a toolbar', () => {
    renderHeader();
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('Copy link copies location.href, reads "Link copied" for 2 s and announces it', async () => {
    const user = renderHeader();
    const writeText = vi.fn().mockResolvedValue(undefined);
    stubClipboard(writeText);
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    expect(writeText).toHaveBeenCalledWith(window.location.href);
    expect(await screen.findByRole('button', { name: 'Link copied' })).toBeInTheDocument();
    expect(useExploreStore.getState().announcement).toBe(LINK_COPIED);
    act(() => {
      vi.advanceTimersByTime(2100);
    });
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('a refused clipboard announces the failure and keeps the label', async () => {
    const user = renderHeader();
    stubClipboard(vi.fn().mockRejectedValue(new Error('denied')));
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    await vi.waitFor(() => expect(useExploreStore.getState().announcement).toBe(LINK_COPY_FAILED));
    expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  });

  it('a missing clipboard API announces the failure too', async () => {
    const user = renderHeader();
    Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
    await user.click(screen.getByRole('button', { name: 'Copy link' }));
    await vi.waitFor(() => expect(useExploreStore.getState().announcement).toBe(LINK_COPY_FAILED));
  });
});
