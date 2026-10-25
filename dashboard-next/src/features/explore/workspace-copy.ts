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

export const LINK_COPIED = 'Link copied.';
export const LINK_COPY_FAILED = 'Link could not be copied. Copy it from the address bar.';
