import type { EmbeddingMatrix } from '@/features/contract';

/**
 * Nearest reference sites by cosine similarity over all embedding dimensions (06-10, D-07). This list is
 * the authority; the sound-space scatter only illustrates it.
 *
 * Precision: values are float32 in the matrix, but every product and sum is accumulated in a JavaScript
 * double (float64), the same arithmetic as the committed numpy float64 reference
 * (tests/fixtures/nearest-reference.py). Near-ties exist (the smallest gap among the top six is about
 * 2e-6), so accumulating in float32 would reorder neighbours. Ties are broken by site_id, ascending.
 *
 * Norms are computed once per matrix and cached; one ranking is a single pass of count x dim products.
 */

export interface NearestSite {
  siteId: string;
  /** 1 for the nearest. There is deliberately no similarity value: the list is rank only. */
  rank: number;
}

const NORMS = new WeakMap<EmbeddingMatrix, Float64Array>();

function normsOf(embeddings: EmbeddingMatrix): Float64Array {
  const cached = NORMS.get(embeddings);
  if (cached !== undefined) return cached;
  const { matrix, count, dim } = embeddings;
  const norms = new Float64Array(count);
  for (let row = 0; row < count; row += 1) {
    let sum = 0;
    const base = row * dim;
    for (let column = 0; column < dim; column += 1) {
      const value = matrix[base + column]!;
      sum += value * value;
    }
    norms[row] = Math.sqrt(sum);
  }
  NORMS.set(embeddings, norms);
  return norms;
}

/**
 * The `k` nearest other sites to `siteId`, or null when the site has no embedding row. The site itself
 * is excluded. A zero-norm row has no direction and ranks last (similarity 0).
 */
export function rankNearest(embeddings: EmbeddingMatrix, siteId: string, k = 5): NearestSite[] | null {
  const own = embeddings.rowOf.get(siteId);
  if (own === undefined) return null;

  const { matrix, count, dim, rowSiteIds } = embeddings;
  const norms = normsOf(embeddings);
  const ownBase = own * dim;
  const scored: { siteId: string; similarity: number }[] = [];
  for (let row = 0; row < count; row += 1) {
    if (row === own) continue;
    const base = row * dim;
    let dot = 0;
    for (let column = 0; column < dim; column += 1) dot += matrix[ownBase + column]! * matrix[base + column]!;
    const denominator = norms[own]! * norms[row]!;
    scored.push({ siteId: rowSiteIds[row]!, similarity: denominator === 0 ? 0 : dot / denominator });
  }

  scored.sort((a, b) => {
    if (a.similarity !== b.similarity) return b.similarity - a.similarity;
    return a.siteId < b.siteId ? -1 : a.siteId > b.siteId ? 1 : 0;
  });
  return scored.slice(0, k).map((entry, index) => ({ siteId: entry.siteId, rank: index + 1 }));
}
