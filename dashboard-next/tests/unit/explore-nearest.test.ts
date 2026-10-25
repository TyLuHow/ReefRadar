// @vitest-environment jsdom
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen, waitFor } from '@testing-library/react';
import { withNuqsTestingAdapter } from 'nuqs/adapters/testing';
import * as fs from 'node:fs';
import * as path from 'node:path';
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ContractSite, EmbeddingMatrix } from '@/features/contract';
import { rankNearest } from '@/features/explore/nearest';
import { NEAREST_CAVEAT, NEAREST_NO_EMBEDDING, NEAREST_UNAVAILABLE, nearestSubtitle } from '@/features/explore/inspector-copy';
import { NearestSites } from '@/features/explore/views/NearestSites';
import {
  REPO_ROOT,
  installContractFetch,
  readContractJson,
  resetContractStore,
  setContractPin,
  type ContractFetchHandle,
} from './support/contract-fetch';

/**
 * The nearest-sites ranking (06-10). The expectation is the committed numpy float64 reference
 * (tests/fixtures/nearest-reference.json, written by nearest-reference.py beside it) for all 48 embedded
 * sites: near-ties exist (the smallest gap among the top six is about 2e-6), so three sites would prove
 * nothing. The embeddings file is decoded here independently, with Buffer.readFloatLE, not with the
 * app's loader.
 */

interface Manifest {
  artifacts: { embeddings: { uri: string; count: number; dim: number; row_site_ids: string[] } };
}

const EMBEDDINGS = (readContractJson('contracts/bucket/contract/v1.json') as Manifest).artifacts.embeddings;
const SITES = (readContractJson('contracts/bucket/v1/sites.json') as { sites: ContractSite[] }).sites;
const REFERENCE = JSON.parse(fs.readFileSync(path.join(REPO_ROOT, 'dashboard-next', 'tests', 'fixtures', 'nearest-reference.json'), 'utf8')) as {
  count: number;
  dim: number;
  top5: Record<string, string[]>;
};

function matrixFromFile(): EmbeddingMatrix {
  const buffer = fs.readFileSync(path.join(REPO_ROOT, 'contracts', 'bucket', ...EMBEDDINGS.uri.split('/')));
  const { count, dim } = EMBEDDINGS;
  const matrix = new Float32Array(count * dim);
  for (let index = 0; index < matrix.length; index += 1) matrix[index] = buffer.readFloatLE(index * 4);
  return matrixOf(matrix, count, dim, EMBEDDINGS.row_site_ids);
}

function matrixOf(matrix: Float32Array, count: number, dim: number, ids: readonly string[]): EmbeddingMatrix {
  return { matrix, count, dim, rowSiteIds: ids, rowOf: new Map(ids.map((id, row) => [id, row])) };
}

describe('rankNearest', () => {
  const embeddings = matrixFromFile();

  it('the reference file covers every embedded site', () => {
    expect(REFERENCE.count).toBe(EMBEDDINGS.count);
    expect(Object.keys(REFERENCE.top5).sort()).toEqual([...EMBEDDINGS.row_site_ids].sort());
  });

  it('equals the float64 numpy top five for every embedded site and never lists the site itself', () => {
    for (const siteId of EMBEDDINGS.row_site_ids) {
      const ranked = rankNearest(embeddings, siteId, 5);
      expect(ranked, siteId).not.toBeNull();
      expect(ranked!.map((entry) => entry.siteId), siteId).toEqual(REFERENCE.top5[siteId]);
      expect(ranked!.map((entry) => entry.siteId), siteId).not.toContain(siteId);
      expect(ranked!.map((entry) => entry.rank)).toEqual([1, 2, 3, 4, 5]);
    }
  });

  it('exposes rank only: an entry has no similarity or distance value', () => {
    const [first] = rankNearest(embeddings, EMBEDDINGS.row_site_ids[0]!, 5)!;
    expect(Object.keys(first!).sort()).toEqual(['rank', 'siteId']);
  });

  it('orders candidates at identical similarity by site_id', () => {
    // Rows b and c are the same vector, so their similarity to a is identical; the row order is c before b.
    const ids = ['a', 'c', 'b', 'd'];
    const matrix = new Float32Array([1, 0, 0, 1, 1, 0, 1, 1, 0, 0, 1, 0]);
    const embeddingsTie = matrixOf(matrix, 4, 3, ids);
    expect(rankNearest(embeddingsTie, 'a', 3)!.map((entry) => entry.siteId)).toEqual(['b', 'c', 'd']);
  });

  it('returns null for a site with no embedding row', () => {
    const locationOnly = SITES.find((site) => site.reference_role === 'location_only')!;
    expect(rankNearest(embeddings, locationOnly.site_id, 5)).toBeNull();
    expect(rankNearest(embeddings, 'no_such_site', 5)).toBeNull();
  });

  it('returns fewer than k when fewer sites exist, and ranks a zero vector last', () => {
    const ids = ['a', 'b', 'z'];
    const matrix = new Float32Array([1, 0, 0, 0, 0, 0, 0.5, 0.5, 0]);
    expect(rankNearest(matrixOf(matrix, 3, 3, ids), 'a', 5)!.map((entry) => entry.siteId)).toEqual(['z', 'b']);
  });
});

describe('NearestSites rendering', () => {
  let handle: ContractFetchHandle;
  let client: QueryClient;
  const acoustic = SITES.find((site) => site.site_id === 'ind_H1')!;
  const locationOnly = SITES.find((site) => site.reference_role === 'location_only')!;

  beforeEach(() => {
    handle = installContractFetch({ latest: 1 });
    client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    setContractPin({ kind: 'unpinned' });
  });
  afterEach(() => {
    handle.restore();
    client.clear();
    resetContractStore();
  });

  function renderNearest(site: ContractSite) {
    const Nuqs = withNuqsTestingAdapter();
    const wrapper = ({ children }: { children: ReactNode }) =>
      createElement(QueryClientProvider, { client }, createElement(Nuqs, null, children));
    return render(createElement(NearestSites, { site }), { wrapper });
  }

  it('lists five rows with rank, id, dataset and place, and nothing that reads as a score', async () => {
    renderNearest(acoustic);
    const list = await screen.findByTestId('nearest-list');
    await waitFor(() => expect(list.querySelectorAll('button')).toHaveLength(5));
    const expected = REFERENCE.top5[acoustic.site_id]!;
    const rows = [...list.querySelectorAll('button')];
    expect(rows.map((row) => row.getAttribute('data-site-id'))).toEqual(expected);
    rows.forEach((row, index) => {
      const neighbour = SITES.find((site) => site.site_id === expected[index])!;
      expect(row.textContent).toContain(String(index + 1));
      expect(row.textContent).toContain(neighbour.site_id);
      expect(row.textContent).toContain(`${neighbour.dataset_name} · ${neighbour.location_label}`);
    });

    const text = screen.getByTestId('site-nearest').textContent ?? '';
    expect(text).not.toContain('%');
    expect(text).not.toMatch(/\bscore\b/i);
    expect(text).not.toMatch(/\bmatch/i);
    expect(text).not.toMatch(/similarity:?\s*[-−]?\d/i);
    expect(text).not.toMatch(/\d\.\d/);
  });

  it('states the method, the rank population and the confound caveat', async () => {
    renderNearest(acoustic);
    await screen.findByTestId('nearest-list');
    expect(screen.getByText(nearestSubtitle(EMBEDDINGS.dim, EMBEDDINGS.count - 1))).toBeInTheDocument();
    expect(screen.getByText(NEAREST_CAVEAT)).toBeInTheDocument();
  });

  it('holds five 44 px skeleton rows and no list while the embeddings load', async () => {
    renderNearest(acoustic);
    const loading = await screen.findByTestId('nearest-loading');
    expect(loading.children).toHaveLength(5);
    expect(screen.queryByTestId('nearest-list')).toBeNull();
    await screen.findByTestId('nearest-list');
    expect(screen.queryByTestId('nearest-loading')).toBeNull();
  });

  it('a location-only site says it has no embedding and lists nothing', async () => {
    renderNearest(locationOnly);
    expect(await screen.findByText(NEAREST_NO_EMBEDDING)).toBeInTheDocument();
    expect(screen.queryByTestId('nearest-list')).toBeNull();
  });

  it('embeddings that fail verification show the unavailable line and no list', async () => {
    handle.mutate('v1/embeddings.f32', (bytes) => {
      const copy = new Uint8Array(bytes);
      copy[10] = copy[10]! ^ 1;
      return copy;
    });
    renderNearest(acoustic);
    expect(await screen.findByText(NEAREST_UNAVAILABLE)).toBeInTheDocument();
    expect(screen.queryByTestId('nearest-list')).toBeNull();
    expect(screen.queryAllByRole('button')).toHaveLength(0);
  });
});
