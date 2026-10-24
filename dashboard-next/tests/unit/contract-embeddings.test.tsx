/**
 * useEmbeddings (06-10): the reference embeddings reach the page only through the verified contract
 * client, with useProjection's query policy. The expected count and dimension are read from the committed
 * manifest (contracts/bucket/contract/v1.json), never typed here.
 */
import { createElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { renderHook, waitFor } from '@testing-library/react';
import { useEmbeddings } from '@/features/contract';
import { installContractFetch, readContractJson, resetContractStore, setContractPin, type ContractFetchHandle } from './support/contract-fetch';

function wrapperFor(client: QueryClient) {
  return function Wrapper({ children }: { children: ReactNode }) {
    return createElement(QueryClientProvider, { client }, children);
  };
}

const ENTRY = (
  readContractJson('contracts/bucket/contract/v1.json') as { artifacts: { embeddings: { count: number; dim: number; row_site_ids: string[] } } }
).artifacts.embeddings;

describe('useEmbeddings', () => {
  let handle: ContractFetchHandle;
  let client: QueryClient;
  beforeEach(() => {
    handle = installContractFetch({ latest: 1 });
    client = new QueryClient();
    setContractPin({ kind: 'unpinned' });
  });
  afterEach(() => {
    handle.restore();
    client.clear();
    resetContractStore();
  });

  it('resolves to the verified matrix with the manifest count and dimension', async () => {
    const { result } = renderHook(() => useEmbeddings(), { wrapper: wrapperFor(client) });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(result.current.data).toBeDefined());
    expect(result.current.data?.count).toBe(ENTRY.count);
    expect(result.current.data?.dim).toBe(ENTRY.dim);
    expect(result.current.data?.rowSiteIds).toEqual(ENTRY.row_site_ids);
    expect(result.current.data?.matrix).toHaveLength(ENTRY.count * ENTRY.dim);
    expect(result.current.verified).toBe(true);
    expect(result.current.version).toBe(1);
    expect(handle.requests).toContain('v1/embeddings.f32');
    expect(handle.refused).toEqual([]);
  });

  it('keys the data by contract version', async () => {
    const { result } = renderHook(() => useEmbeddings(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const keys = client
      .getQueryCache()
      .getAll()
      .map((query) => JSON.stringify(query.queryKey));
    expect(keys).toContain(JSON.stringify(['contract', 1, 'embeddings']));
  });

  it('a one-byte change to the served embeddings is an integrity error, never data', async () => {
    handle.mutate('v1/embeddings.f32', (bytes) => {
      const copy = new Uint8Array(bytes);
      copy[copy.length - 3] = copy[copy.length - 3]! ^ 1;
      return copy;
    });
    const { result } = renderHook(() => useEmbeddings(), { wrapper: wrapperFor(client) });
    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error?.name).toBe('ContractIntegrityError');
    expect(result.current.data).toBeUndefined();
    expect(result.current.isLoading).toBe(false);
  });
});
