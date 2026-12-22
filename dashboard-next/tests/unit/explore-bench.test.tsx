// @vitest-environment jsdom
/**
 * The Bench (06-12, UI-SPEC "Bench"): the header, the honest empty states, the collapse state in the URL,
 * the stop-on-change announcement and the attribution line. The clip loader and the transport are stubbed
 * (jsdom has no AudioContext and no canvas), so what is proven here is which clip the Bench asks for, what
 * it says when there is none, and what it announces; the real decode, the drawing and the playback state
 * machine are the Phase 4 components' own tests and the e2e spec's.
 */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen, within } from '@testing-library/react';
import { withNuqsTestingAdapter, type UrlUpdateEvent } from 'nuqs/adapters/testing';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ContractSite } from '@/features/contract';
import {
  excerptIdentity,
  excerptStatus,
  provenanceChipText,
  whyPanelDataFromSite,
  type SpectrogramMatrix,
  type TransportController,
} from '@/features/instrument';
import { excerptIdentity as fixturesExcerptIdentity, excerptStatus as fixturesExcerptStatus } from '@/features/fixtures/parts/excerptIdentity';
import citations from '@/data/citations.json';
import { Bench } from '@/features/explore/Bench';
import { NO_WEB_AUDIO_NOTE } from '@/features/instrument/NativeAudioFallback';
import { clusterSlug } from '@/features/explore/ids';
import { excerptForSite, recordedSiteIds } from '@/features/explore/recordings';
import { useExploreStore } from '@/features/explore/store';
import { useSelection } from '@/features/explore/url-state';
import { useCompareClips } from '@/features/explore/useCompareClips';
import { benchAttribution, benchNoClip, compareButtonLabel, playbackStopped } from '@/features/explore/workspace-copy';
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
  /** Excerpt ids whose transport was told to play or pause. */
  pressed: [] as string[],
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
      blocked: false,
      band: null,
      playPause: () => {
        const id = clips[0]?.id;
        if (id === undefined) return;
        stub.pressed.push(id);
        stub.playing.delete(id);
      },
      step: () => undefined,
      seek: () => undefined,
      toStart: () => undefined,
      toEnd: () => undefined,
      setMix: () => undefined,
      setMixGains: () => undefined,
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

describe('compareButtonLabel', () => {
  it('names two or three ids', () => {
    expect(compareButtonLabel(['ind_H1', 'ind_D1'])).toBe('Compare ind_H1 and ind_D1');
    expect(compareButtonLabel(['ind_H1', 'ind_D1', 'aus_H1'])).toBe('Compare ind_H1, ind_D1 and aus_H1');
  });
});

describe('excerptIdentity (moved to the instrument barrel)', () => {
  it('is the same function the fixtures path re-exports, and reads every field from the manifest excerpt', () => {
    expect(fixturesExcerptIdentity).toBe(excerptIdentity);
    expect(fixturesExcerptStatus).toBe(excerptStatus);
    const excerpt = excerptForSite(A.site_id)!;
    expect(excerptIdentity(excerpt)).toMatchObject({
      clipId: excerpt.excerpt_id,
      siteId: excerpt.site_id,
      recordedAt: excerpt.recorded_at_recorder_clock,
      rmsDbfs: excerpt.rms_dbfs,
    });
  });
});

describe('useCompareClips', () => {
  beforeEach(() => {
    stub.clipMode = 'ready';
    stub.requested = [];
  });

  it('builds one row per member in slot order, each keyed by its own excerpt id, with the contract dataset name in its caption', () => {
    const { result } = renderHook(() => useCompareClips([A.site_id, B.site_id], SITES));
    expect(result.current.rows.map((row) => row.slot)).toEqual(['A', 'B']);
    expect(result.current.rows.map((row) => row.identity?.clipId)).toEqual([
      excerptForSite(A.site_id)!.excerpt_id,
      excerptForSite(B.site_id)!.excerpt_id,
    ]);
    expect(result.current.rows.map((row) => row.caption?.dataset)).toEqual([A.dataset_name, B.dataset_name]);
    expect(result.current.clips.map((clip) => clip.id)).toEqual(result.current.rows.map((row) => row.identity?.clipId));
    expect(result.current.ready).toBe(true);
    expect(result.current.failed).toBe(false);
  });

  it('keeps a row loading until the contract site (and so its dataset name) is known', () => {
    const { result } = renderHook(() => useCompareClips([A.site_id, B.site_id], []));
    expect(result.current.rows.map((row) => row.state)).toEqual(['loading', 'loading']);
    expect(result.current.ready).toBe(false);
  });

  it('takes at most three members and never asks for a fourth clip', () => {
    const four = WITH_CLIP.slice(0, 4).map((site) => site.site_id);
    const { result } = renderHook(() => useCompareClips(four, SITES));
    expect(result.current.rows).toHaveLength(3);
    expect(new Set(stub.requested.filter((path) => path !== null))).toEqual(
      new Set(four.slice(0, 3).map((id) => excerptForSite(id)!.url_path)),
    );
  });

  it('gives a member with no recording an error row and asks for no audio for it', () => {
    const { result } = renderHook(() => useCompareClips([WITHOUT_CLIP.site_id, A.site_id], SITES));
    expect(result.current.rows[0]).toEqual({ slot: 'A', state: 'error' });
    expect(result.current.failed).toBe(true);
    expect(stub.requested.filter((path) => path !== null)).toEqual([excerptForSite(A.site_id)!.url_path]);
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

    it('with no Web Audio it keeps the spectrogram, offers a native audio player and says what is off (07-22)', () => {
      stub.forced = 'unsupported';
      const { container } = renderBench(`?site=${A.site_id}`);
      expect(container.querySelector('[data-spectrogram]')).not.toBeNull();
      const audio = container.querySelector('audio[controls]');
      expect(audio).not.toBeNull();
      expect(audio?.getAttribute('preload')).toBe('none');
      expect(audio?.getAttribute('src')).toBe(excerptForSite(A.site_id)?.url_path);
      expect(audio?.getAttribute('aria-label')).toBe(`Play ${A.site_id}`);
      expect(screen.getByTestId('bench-no-web-audio').textContent).toBe(NO_WEB_AUDIO_NOTE);
      // The Phase 4 Transport is replaced, not shown beside the native player.
      expect(container.querySelector('[data-transport]')).toBeNull();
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

  describe('the compare set (06-12, UI-SPEC A-12)', () => {
    const C = WITH_CLIP[2]!;
    const chipsOf = () => screen.getByRole('list', { name: 'Recordings to compare' });
    const compareButtons = () => screen.queryAllByRole('button', { name: /^Compare / });

    it('shows no chips and no Compare button for an empty set', () => {
      renderBench(`?site=${A.site_id}`);
      expect(screen.queryByRole('list', { name: 'Recordings to compare' })).toBeNull();
      expect(compareButtons()).toHaveLength(0);
    });

    it('with one member shows its chip and no Compare button at all, enabled or disabled', () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id}`);
      expect(within(chipsOf()).getByRole('button', { name: `A · ${A.site_id}` })).toBeInTheDocument();
      expect(compareButtons()).toHaveLength(0);
    });

    it('with two members the chips carry the slot letters and the Compare button names both', () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id},${B.site_id}`);
      const chips = within(chipsOf());
      expect(chips.getByRole('button', { name: `A · ${A.site_id}` })).toBeInTheDocument();
      expect(chips.getByRole('button', { name: `B · ${B.site_id}` })).toBeInTheDocument();
      expect(chips.getByRole('button', { name: `Remove ${A.site_id} from compare` })).toBeInTheDocument();
      const buttons = compareButtons();
      expect(buttons).toHaveLength(1);
      expect(buttons[0]).toHaveAccessibleName(`Compare ${A.site_id} and ${B.site_id}`);
      expect(buttons[0]).toBeEnabled();
    });

    it('with three members the Compare button reads "Compare A, B and C"', () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id},${B.site_id},${C.site_id}`);
      expect(compareButtons()[0]).toHaveAccessibleName(`Compare ${A.site_id}, ${B.site_id} and ${C.site_id}`);
    });

    it('pressing a chip id selects that site with a pushed history entry', async () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id},${B.site_id}`);
      fireEvent.click(within(chipsOf()).getByRole('button', { name: `B · ${B.site_id}` }));
      await settle();
      expect(updates.at(-1)?.searchParams.get('site')).toBe(B.site_id);
      expect(updates.at(-1)?.options.history).toBe('push');
    });

    it('pressing x removes that member from cmp and announces it; one left means no Compare button', async () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id},${B.site_id}`);
      fireEvent.click(within(chipsOf()).getByRole('button', { name: `Remove ${B.site_id} from compare` }));
      await settle();
      expect(updates.at(-1)?.searchParams.get('cmp')).toBe(A.site_id);
      expect(useExploreStore.getState().announcement).toBe(`Removed ${B.site_id} from compare.`);
      expect(compareButtons()).toHaveLength(0);
      expect(within(chipsOf()).queryByRole('button', { name: new RegExp(B.site_id) })).toBeNull();
    });

    it('opening the compare dialog pauses a playing Bench clip once, and never starts an idle one', async () => {
      const excerptId = excerptForSite(A.site_id)!.excerpt_id;
      for (const playing of [true, false]) {
        stub.playing = new Set(playing ? [excerptId] : []);
        stub.pressed = [];
        const view = renderBench(`?site=${A.site_id}&cmp=${A.site_id},${B.site_id}`);
        fireEvent.click(compareButtons()[0]!);
        await screen.findByRole('dialog', { name: 'Compare recordings' });
        expect(useExploreStore.getState().compareOpen).toBe(true);
        expect(stub.pressed).toEqual(playing ? [excerptId] : []);
        view.unmount();
        expect(useExploreStore.getState().compareOpen).toBe(false);
      }
    });

    it('removing the last chip moves focus to the Bench button, not to the page', async () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id}`);
      const remove = within(chipsOf()).getByRole('button', { name: `Remove ${A.site_id} from compare` });
      remove.focus();
      fireEvent.click(remove);
      await settle();
      expect(screen.queryByRole('list', { name: 'Recordings to compare' })).toBeNull();
      expect(screen.getByRole('button', { name: 'Collapse bench' })).toHaveFocus();
    });

    it('the Compare button opens a dialog named "Compare recordings" with one deck row per member', async () => {
      renderBench(`?site=${A.site_id}&cmp=${A.site_id},${B.site_id}`);
      expect(screen.queryByRole('dialog')).toBeNull();
      fireEvent.click(compareButtons()[0]!);
      const dialog = await screen.findByRole('dialog', { name: 'Compare recordings' });
      const rows = dialog.querySelectorAll('[data-compare-row]');
      expect([...rows].map((row) => row.getAttribute('data-slot'))).toEqual(['A', 'B']);
      // Each row is one member's own recording: its site id is in the row, and the clips asked for are those two excerpts.
      expect(within(dialog).getAllByText(A.site_id).length).toBeGreaterThan(0);
      expect(within(dialog).getAllByText(B.site_id).length).toBeGreaterThan(0);
      const asked = new Set(stub.requested);
      expect(asked.has(excerptForSite(A.site_id)!.url_path)).toBe(true);
      expect(asked.has(excerptForSite(B.site_id)!.url_path)).toBe(true);
      // The dialog's open state is not in the URL.
      expect(updates).toHaveLength(0);
    });
  });

  it('never requests a clip for a selection that has none', async () => {
    renderBench('');
    fireEvent.click(screen.getByText('pick none'));
    await settle();
    expect(stub.requested.every((path) => path === null)).toBe(true);
  });
});
