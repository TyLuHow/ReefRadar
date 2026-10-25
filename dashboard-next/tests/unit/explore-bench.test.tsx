// @vitest-environment jsdom
/**
 * The Bench (06-12, UI-SPEC "Bench"): the header, the honest empty states, the collapse state in the URL,
 * the stop-on-change announcement and the attribution line. The clip loader and the transport are stubbed
 * (jsdom has no AudioContext and no canvas), so what is proven here is which clip the Bench asks for, what
 * it says when there is none, and what it announces; the real decode, the drawing and the playback state
 * machine are the Phase 4 components' own tests and the e2e spec's.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContractSite } from '@/features/contract';
import { provenanceChipText, whyPanelDataFromSite, type SpectrogramMatrix, type TransportController } from '@/features/instrument';
import citations from '@/data/citations.json';
import { Bench } from '@/features/explore/Bench';
import { clusterSlug } from '@/features/explore/ids';
import { excerptForSite, recordedSiteIds } from '@/features/explore/recordings';
import { useExploreStore } from '@/features/explore/store';
import { useSelection } from '@/features/explore/url-state';
import { benchAttribution, benchNoClip, playbackStopped } from '@/features/explore/workspace-copy';
import { STATUS_LABELS } from '@/features/ui';
import { excerptCitationId } from '@/lib/audio-manifest';
import { installContractFetch, readContractJson, resetContractStore, setContractPin, type ContractFetchHandle } from './support/contract-fetch';

// ---- stubs: the clip loader and the transport --------------------------------------------------

const stub = vi.hoisted(() => ({
  clipMode: 'ready' as 'ready' | 'loading' | 'error',
  /** Excerpt ids the stub transport reports as playing. */
  playing: new Set<string>(),
  /** When set, every transport reports this status (the unsupported path). */
  forced: null as string | null,
  requested: [] as (string | null)[],
}));

vi.mock('@/features/instrument', async (importOriginal) => {
  const original = await importOriginal<typeof import('@/features/instrument')>();
  const matrix = {
    frames: 10,
    bins: 5,
    durationSeconds: 30,
    sampleRate: 16000,
    fftSize: 1024,
    hopSeconds: 3,
    dbMin: -120,
    dbMax: -50,
    data: new Float32Array(50),
  } as unknown as SpectrogramMatrix;
  const ready = { status: 'ready' as const, matrix, samples: new Float32Array(480000), sampleRate: 16000, buffer: new ArrayBuffer(8) };
  return {
    ...original,
    useClipSpectrogram: (urlPath: string | null) => {
      stub.requested.push(urlPath);
      if (urlPath === null) return { status: 'idle' as const };
      if (stub.clipMode === 'loading') return { status: 'loading' as const };
      if (stub.clipMode === 'error') return { status: 'error' as const, error: new Error('x') };
      return ready;
    },
    useTransport: ({ clips }: { clips: { id: string }[] }): TransportController => ({
      status: (stub.forced ?? (clips[0] !== undefined && stub.playing.has(clips[0].id) ? 'playing' : 'idle')) as TransportController['status'],
      positionS: 0,
      durationS: 30,
      error: null,
      playPause: () => undefined,
      step: () => undefined,
      seek: () => undefined,
      toStart: () => undefined,
      toEnd: () => undefined,
      setMix: () => undefined,
    }),
  };
});

// ---- the committed data ---------------------------------------------------------------------------

const SITES = (readContractJson('contracts/bucket/v1/sites.json') as { sites: ContractSite[] }).sites;
const RECORDED = recordedSiteIds();
const WITH_CLIP = SITES.filter((site) => RECORDED.has(site.site_id));
const A = WITH_CLIP[0]!;
const B = WITH_CLIP[1]!;
const WITHOUT_CLIP = SITES.find((site) => !RECORDED.has(site.site_id))!;
const MARRS_DOI = citations.citations.marrs.doi;
const MARRS_LICENCE = citations.citations.marrs.licence;

describe('benchAttribution and the Bench copy', () => {
  it('starts with "Audio: " and carries the MARRS DOI and licence from citations.json', () => {
    const line = benchAttribution('marrs');
    expect(line.startsWith('Audio: ')).toBe(true);
    expect(line).toContain(`https://doi.org/${MARRS_DOI}`);
    expect(line).toContain(MARRS_LICENCE);
    expect(line).toContain(' · ');
  });

  it('is built for the dataset the audio manifest names', () => {
    expect(benchAttribution(excerptCitationId())).toBe(benchAttribution('marrs'));
  });

  it('writes the two announcements and the no-clip copy with the id in it', () => {
    expect(playbackStopped('ind_D1')).toBe('Playback stopped. Clip changed to ind_D1.');
    expect(benchNoClip('x_1')).toEqual({
      title: 'No recording available for x_1.',
      body: 'Its reference label and sources are shown in the Inspector.',
    });
  });
});

// ---- rendering --------------------------------------------------------------------------------------

describe('Bench', () => {
  let handle: ContractFetchHandle;
  let client: QueryClient;
  let updates: UrlUpdateEvent[];

  beforeEach(() => {
    handle = installContractFetch({ latest: 1 });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    setContractPin({ kind: 'unpinned' });
    updates = [];
    stub.clipMode = 'ready';
    stub.playing = new Set();
    stub.forced = null;
    stub.requested = [];
    useExploreStore.setState({ announcement: '', notice: null });
  });
  afterEach(() => {
    handle.restore();
    client.clear();
    resetContractStore();
    vi.restoreAllMocks();
  });

  /** Renders the Bench on a query string, with a row of buttons that change the selection through the real writers. */
  function renderBench(search: string) {
    function Pickers() {
      const { selectSite, selectCluster, clearSelection } = useSelection();
      return (
        <div>
          <button onClick={() => selectSite(A.site_id)}>pick A</button>
          <button onClick={() => selectSite(B.site_id)}>pick B</button>
          <button onClick={() => selectSite(WITHOUT_CLIP.site_id)}>pick none</button>
          <button onClick={() => selectCluster(clusterSlug(A.region))}>pick cluster</button>
          <button onClick={clearSelection}>clear</button>
        </div>
      );
    }
    const Nuqs = withNuqsTestingAdapter({ searchParams: search, hasMemory: true, onUrlUpdate: (event) => updates.push(event) });
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, createElement(Nuqs, null, children));
    return render(
      <>
        <Bench sites={SITES} />
        <Pickers />
      </>,
      { wrapper },
    );
  }

  async function settle() {
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 30));
    });
  }

  describe('empty states', () => {
    it('nothing selected says so and where to start', () => {
      renderBench('?bench=1');
      expect(screen.getByText('No recording selected.')).toBeInTheDocument();
      expect(screen.getByText('Choose a site to listen.')).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Playback' })).toBeNull();
    });

    it('a selected cluster asks for a site in the cluster', () => {
      renderBench(`?bench=1&cluster=${clusterSlug(A.region)}`);
      expect(screen.getByText('No recording selected.')).toBeInTheDocument();
      expect(screen.getByText('Choose a site in this cluster to listen.')).toBeInTheDocument();
    });

    it('a site without a clip says so with no Transport and no well, and points to the Inspector', () => {
      const { container } = renderBench(`?bench=1&site=${WITHOUT_CLIP.site_id}`);
      const copy = benchNoClip(WITHOUT_CLIP.site_id);
      expect(screen.getByText(copy.title)).toBeInTheDocument();
      expect(screen.getByText(copy.body)).toBeInTheDocument();
      expect(screen.queryByRole('group', { name: 'Playback' })).toBeNull();
      expect(container.querySelector('[data-spectrogram], [data-spectrogram-state]')).toBeNull();
      // No audio was asked for: the Bench never substitutes another site's clip.
      expect(stub.requested.every((path) => path === null)).toBe(true);
    });
  });

  describe('a site with a clip', () => {
    it('asks only for that site\'s committed excerpt and shows the Transport, the caption and the attribution', () => {
      renderBench(`?site=${A.site_id}`);
      const excerpt = excerptForSite(A.site_id)!;
      expect(new Set(stub.requested)).toEqual(new Set([excerpt.url_path]));
      expect(screen.getByRole('group', { name: 'Playback' })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Play' })).toBeEnabled();
      expect(screen.getByTestId('bench-attribution').textContent).toBe(benchAttribution(excerptCitationId()));
    });

    it('shows the id with its status word and a source chip in the header', () => {
      renderBench(`?site=${A.site_id}`);
      const bench = screen.getByRole('region', { name: 'Listening bench' });
      expect(within(bench).getByText('LISTENING BENCH')).toBeInTheDocument();
      expect(within(bench).getByTestId('bench-site-id').textContent).toBe(A.site_id);
      expect(within(bench).getByText(STATUS_LABELS[A.status])).toBeInTheDocument();
      const chip = provenanceChipText('source', whyPanelDataFromSite(A, { datasetVersion: null }));
      expect(chip).toContain(A.licence);
      expect(within(bench).getByRole('button', { name: chip })).toBeInTheDocument();
    });

    it('shows the loading wording of the Phase 4 states', () => {
      stub.clipMode = 'loading';
      renderBench(`?site=${A.site_id}`);
      expect(screen.getByText('Drawing spectrogram…')).toBeInTheDocument();
      expect(screen.getByText('Loading audio…')).toBeInTheDocument();
    });

    it('shows the error wording of the Phase 4 states', () => {
      stub.clipMode = 'error';
      renderBench(`?site=${A.site_id}`);
      expect(screen.getByText('Audio could not be loaded.')).toBeInTheDocument();
      expect(screen.getByText('Check your connection, then try again.')).toBeInTheDocument();
    });

    it('shows the unsupported wording and keeps the spectrogram', () => {
      stub.forced = 'unsupported';
      const { container } = renderBench(`?site=${A.site_id}`);
      expect(screen.getByText('This browser cannot play audio.')).toBeInTheDocument();
      expect(screen.getByText('The spectrogram and readings still work.')).toBeInTheDocument();
      expect(container.querySelector('[data-spectrogram]')).not.toBeNull();
    });
  });

  describe('open and collapsed (the bench key)', () => {
    it('with no key it is open for a recorded site and collapsed for an unrecorded one', () => {
      const open = renderBench(`?site=${A.site_id}`);
      const toggle = screen.getByRole('button', { name: 'Collapse bench' });
      expect(toggle).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByTestId('bench-body')).toBeInTheDocument();
      open.unmount();

      renderBench(`?site=${WITHOUT_CLIP.site_id}`);
      expect(screen.getByRole('button', { name: 'Expand bench' })).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByText(benchNoClip(WITHOUT_CLIP.site_id).title)).toBeNull();
    });

    it('bench=0 collapses a recorded site and bench=1 opens an unrecorded one', () => {
      const collapsed = renderBench(`?bench=0&site=${A.site_id}`);
      expect(screen.getByRole('button', { name: 'Expand bench' })).toHaveAttribute('aria-expanded', 'false');
      expect(screen.queryByTestId('bench-body')).toBeNull();
      // Collapsed is the header only: the id and the chip stay.
      expect(screen.getByTestId('bench-site-id').textContent).toBe(A.site_id);
      collapsed.unmount();

      renderBench(`?bench=1&site=${WITHOUT_CLIP.site_id}`);
      expect(screen.getByRole('button', { name: 'Collapse bench' })).toHaveAttribute('aria-expanded', 'true');
      expect(screen.getByText(benchNoClip(WITHOUT_CLIP.site_id).title)).toBeInTheDocument();
    });

    it('the toggle writes bench=0 and bench=1 with history replace and flips its label', async () => {
      renderBench(`?site=${A.site_id}`);
      fireEvent.click(screen.getByRole('button', { name: 'Collapse bench' }));
      await settle();
      expect(updates.at(-1)?.searchParams.get('bench')).toBe('0');
      expect(updates.at(-1)?.options.history).toBe('replace');
      expect(screen.queryByTestId('bench-body')).toBeNull();

      fireEvent.click(screen.getByRole('button', { name: 'Expand bench' }));
      await settle();
      expect(updates.at(-1)?.searchParams.get('bench')).toBe('1');
      expect(updates.at(-1)?.options.history).toBe('replace');
      expect(screen.getByTestId('bench-body')).toBeInTheDocument();
    });
  });

  describe('changing the selection while playing', () => {
    const idOf = (siteId: string) => excerptForSite(siteId)!.excerpt_id;

    it('announces "Playback stopped. Clip changed to {id}." when a playing clip is replaced', async () => {
      stub.playing = new Set([idOf(A.site_id)]);
      renderBench(`?site=${A.site_id}`);
      await settle();
      expect(useExploreStore.getState().announcement).toBe('');

      fireEvent.click(screen.getByText('pick B'));
      await settle();
      expect(useExploreStore.getState().announcement).toBe(playbackStopped(B.site_id));
      // The new clip is the new site's own, and it is not playing.
      expect(screen.getByRole('button', { name: 'Play' })).toBeInTheDocument();
      expect(stub.requested.at(-1)).toBe(excerptForSite(B.site_id)!.url_path);
    });

    it('announces the same when the new site has no clip', async () => {
      stub.playing = new Set([idOf(A.site_id)]);
      renderBench(`?site=${A.site_id}`);
      await settle();
      fireEvent.click(screen.getByText('pick none'));
      await settle();
      expect(useExploreStore.getState().announcement).toBe(playbackStopped(WITHOUT_CLIP.site_id));
    });

    it('announces nothing when the clip was not playing', async () => {
      renderBench(`?site=${A.site_id}`);
      await settle();
      fireEvent.click(screen.getByText('pick B'));
      await settle();
      expect(useExploreStore.getState().announcement).toBe('');
    });

    it('announces nothing when the person collapsed the strip first (that ended playback, not a clip change)', async () => {
      stub.playing = new Set([idOf(A.site_id)]);
      renderBench(`?site=${A.site_id}`);
      await settle();
      fireEvent.click(screen.getByRole('button', { name: 'Collapse bench' }));
      await settle();
      fireEvent.click(screen.getByText('pick B'));
      await settle();
      expect(useExploreStore.getState().announcement).toBe('');
    });

    it('announces nothing when the same site is re-selected while playing', async () => {
      stub.playing = new Set([idOf(A.site_id)]);
      renderBench(`?site=${A.site_id}`);
      await settle();
      fireEvent.click(screen.getByText('pick A'));
      await settle();
      expect(useExploreStore.getState().announcement).toBe('');
    });
  });

  it('never requests a clip for a selection that has none', async () => {
    renderBench('');
    fireEvent.click(screen.getByText('pick none'));
    await settle();
    expect(stub.requested.every((path) => path === null)).toBe(true);
  });
});
