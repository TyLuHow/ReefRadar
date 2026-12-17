import type { ContractSite } from '@/features/contract';
import { STATUS_LABELS } from '@/features/ui';
import { formatCitation, getCitation } from '@/lib/citations';

/**
 * The explore workspace's computed strings (06-03, UI-SPEC "Copywriting Contract"). Every number is a
 * parameter, so no count is ever typed in a component (copy-claims.test.ts scans src/** for that).
 */

/** "{n} sites", or "1 site". */
export function pluralSites(n: number): string {
  return `${n} ${n === 1 ? 'site' : 'sites'}`;
}

/** The Atlas header's result count: "{n} sites", or "{k} of {n} sites" while a filter is active. */
export function countLine(k: number, n: number, filtered: boolean): string {
  return filtered ? `${k} of ${pluralSites(n)}` : pluralSites(n);
}

/** The filter rail's header: "Showing {k} of {n} sites". */
export function showingLine(k: number, n: number): string {
  return `Showing ${k} of ${pluralSites(n)}`;
}

/** Announced after each filter change. */
export function filtersAnnouncement(k: number, n: number): string {
  return `${showingLine(k, n)}.`;
}

/** Announced after "Clear filters": every site is shown again. */
export function clearedAnnouncement(n: number): string {
  return `Filters cleared. ${pluralSites(n)} shown.`;
}

/** Announced when a site is selected anywhere (focus stays on the control that was used). */
export function selectionAnnouncement(site: Pick<ContractSite, 'site_id' | 'status' | 'dataset_name'>): string {
  return `Selected ${site.site_id}, ${STATUS_LABELS[site.status]}, ${site.dataset_name}. Inspector updated.`;
}

/** Announced when a place cluster is selected. */
export function clusterAnnouncement(placeLabel: string, n: number): string {
  return `Selected cluster ${placeLabel}, ${pluralSites(n)}.`;
}

/**
 * The attribution line under every clip in the Bench (UI-SPEC "Bench"): "Audio: {APA citation} · {licence}".
 * Built from src/data/citations.json through formatCitation, so the DOI link and the licence are always
 * present wherever audio is heard.
 */
export function benchAttribution(citationId: string): string {
  return `Audio: ${formatCitation(citationId, 'apa')} · ${getCitation(citationId).licence}`;
}

/** The Bench's empty states (UI-SPEC "Bench" states table): nothing selected, a cluster selected, a site with no clip. */
export const BENCH_EMPTY = { title: 'No recording selected.', body: 'Choose a site to listen.' } as const;
export const BENCH_CLUSTER = { title: 'No recording selected.', body: 'Choose a site in this cluster to listen.' } as const;
export function benchNoClip(id: string): { title: string; body: string } {
  return { title: `No recording available for ${id}.`, body: 'Its reference label and sources are shown in the Inspector.' };
}

/** The Compare button's name (UI-SPEC "Bench", Compare set): "Compare {A} and {B}", or "Compare {A}, {B} and {C}" for three. */
export function compareButtonLabel(ids: readonly string[]): string {
  if (ids.length <= 1) return `Compare ${ids.join('')}`.trim();
  const last = ids[ids.length - 1]!;
  return `Compare ${ids.slice(0, -1).join(', ')} and ${last}`;
}

/** Announced when a selection change stops a clip that was playing. */
export function playbackStopped(id: string): string {
  return `Playback stopped. Clip changed to ${id}.`;
}

/** The Peek line of the tablet and phone Inspector sheet with nothing selected (UI-SPEC "Tablet and phone"). */
export function peekLine(k: number): string {
  return `${pluralSites(k)} · Select a site or a cluster`;
}

/** The Peek line before the contract has loaded, and when it could not be: no count, because there is none. */
export const PEEK_LOADING = 'Loading sites…';
export const PEEK_FAILED = 'Sites could not be loaded.';

/** The Peek line with a site selected: "{id} · {status mark} {Status}"; the mark is drawn beside this text, so the text carries the word. */
export function peekSelected(id: string, statusWord: string): string {
  return `${id} · ${statusWord}`;
}

/** The primary button that closes the Filters sheet: "Show {k} sites", "Show 1 site". */
export function showSitesButton(k: number | undefined): string {
  // No count before the contract has loaded: "Show 0 sites" would be a false one.
  return k === undefined ? 'Show sites' : `Show ${pluralSites(k)}`;
}

/** The Atlas header's button that opens the Filters sheet below 1280 px: "Filters", or "Filters (n)" while n filters are active. */
export function filtersButton(n: number): string {
  return n > 0 ? `Filters (${n})` : 'Filters';
}

export const LINK_COPIED = 'Link copied.';
export const LINK_COPY_FAILED = 'Link could not be copied. Copy it from the address bar.';
