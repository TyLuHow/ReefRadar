import type { ContractSite } from '@/features/contract';
import { HABITAT_STATUSES, STATUS_LABELS, type HabitatStatus } from '@/features/ui';
import type { Cluster } from './derive';
import type { ZoomLevel } from './geometry';
import { pluralSites } from './workspace-copy';

/**
 * The Atlas's computed strings (06-05, UI-SPEC "Marks" and "Place-lens states"). Every number is a
 * parameter, so no count is typed here (copy-claims.test.ts scans src/** for that).
 */

/** "{site_id}, {Status word}, {Dataset}" plus ", location only" for a location-only site. */
export function markLabel(site: Pick<ContractSite, 'site_id' | 'status' | 'dataset_name' | 'reference_role'>): string {
  const base = `${site.site_id}, ${STATUS_LABELS[site.status]}, ${site.dataset_name}`;
  return site.reference_role === 'location_only' ? `${base}, location only` : base;
}

/**
 * A hexagon's accessible name: "{Place}, {n} sites: {a} Degraded, {b} Healthy; {m} location only". The
 * status parts list only the statuses present, in ordinal order; `counts` is the status count of the
 * cluster's filtered sites (zeros may be present as keys). The location-only count is read from the sites.
 */
export function clusterLabel(
  cluster: Pick<Cluster, 'label' | 'sites'>,
  counts: ReadonlyMap<HabitatStatus, number>,
): string {
  const parts = HABITAT_STATUSES.flatMap((status) => {
    const n = counts.get(status) ?? 0;
    return n > 0 ? [`${n} ${STATUS_LABELS[status]}`] : [];
  });
  const locationOnly = cluster.sites.filter((site) => site.reference_role === 'location_only').length;
  return `${cluster.label}, ${pluralSites(cluster.sites.length)}: ${parts.join(', ')}; ${locationOnly} location only`;
}

/**
 * The label chip of a site mark (D-09): "{site_id} · {Status word} · {Dataset}". The chip repeats what the mark's
 * accessible name already says, so it carries no other number, no sound and no thumbnail.
 */
export function chipText(site: Pick<ContractSite, 'site_id' | 'status' | 'dataset_name'>): string {
  return `${site.site_id} · ${STATUS_LABELS[site.status]} · ${site.dataset_name}`;
}

/** The label chip of a hexagon: "{Place} · {n} sites" ("1 site"), n being the count the hexagon shows. */
export function clusterChipText(cluster: Pick<Cluster, 'label'>, n: number): string {
  return `${cluster.label} · ${pluralSites(n)}`;
}

/** The mark layer's group name: sites at the sites level, clusters at the two hexagon levels. */
export function markGroupLabel(level: ZoomLevel): string {
  return level === 'sites' ? 'Sites on the map' : 'Clusters on the map';
}

/** Shown in the Atlas footer only while some mark is displaced from its true position. */
export const OFFSET_CAPTION = 'Marks close together are spread apart; a line points to each true position.';

/** Shown under the Atlas header when the basemap tiles fail; the marks stay drawn on the ground colour. */
export const TILES_FAILED = 'Map tiles could not be loaded. Sites are still shown.';

// ---- the sound-space lens (06-09, UI-SPEC "Atlas: sound-space lens") --------------------------------

/**
 * What the sound-space caption quotes from the contract manifest: the explained-variance ratio of each
 * component (`artifacts.projection`) and the embedding dimension (`artifacts.embeddings`). Nothing here is
 * typed: the percentages and 1280 are read from the manifest the page was built from.
 */
export interface ProjectionFacts {
  ratios: readonly number[];
  dim: number;
}

/** The slice of the manifest `projectionFacts` reads; a missing manifest or an unrecorded value gives null. */
export interface ManifestProjectionSource {
  artifacts: {
    embeddings: { dim: number };
    projection: { explained_variance_ratio: readonly number[] };
  };
}

/**
 * The projection's facts, or null when the contract version records no explained variance for two components
 * (empty list, fewer than two ratios, a negative or non-finite one): then the plot is not drawn at all.
 */
export function projectionFacts(manifest: ManifestProjectionSource | undefined): ProjectionFacts | null {
  if (manifest === undefined) return null;
  const ratios = manifest.artifacts.projection.explained_variance_ratio;
  const dim = manifest.artifacts.embeddings.dim;
  if (ratios.length < 2 || !ratios.every((ratio) => Number.isFinite(ratio) && ratio >= 0)) return null;
  if (!Number.isFinite(dim) || dim <= 0) return null;
  return { ratios, dim };
}

/** A ratio as a whole percentage, rounded half up (`Math.round`). */
function percentOf(ratio: number): number {
  return Math.round(ratio * 100);
}

/**
 * The title at the end of a zero line: "Component 1 · {p1}% of variance" and "Component 2 · {p2}%". `index` is
 * the component (0 or 1); `ratios` the manifest's explained-variance ratios.
 */
export function axisTitle(index: 0 | 1, ratios: readonly number[]): string {
  const percent = percentOf(ratios[index] ?? 0);
  return index === 0 ? `Component 1 · ${percent}% of variance` : `Component 2 · ${percent}%`;
}

/** Shown in place of the method line, and with the plot's error state, when the contract records no variance. */
export const VARIANCE_MISSING = 'Explained variance is not recorded for this contract version.';

/** The link at the end of the method line. */
export const METHODS_LINK_LABEL = 'Methods and limits';
/** Where "Methods and limits" goes until the methods page exists. */
export const METHODS_LINK_HREF = '/about';

/**
 * The always-on method line (D-07), without its trailing link. The percentage is the rounded exact sum of the
 * two components (never the sum of the rounded parts) and 1280 is the embeddings artifact's `dim`.
 */
export function methodLine(manifest: ManifestProjectionSource | undefined): string {
  const facts = projectionFacts(manifest);
  if (facts === null) return VARIANCE_MISSING;
  const total = percentOf(facts.ratios[0]! + facts.ratios[1]!);
  return (
    `Position = PCA of SurfPerch embeddings, ${total}% of variance, axes have no units, distance is approximate. ` +
    `Near here does not mean similar in sound; the Inspector's nearest-site list is computed from all ${facts.dim} ${facts.dim === 1 ? 'dimension' : 'dimensions'} ` +
    `and is the authority. Marks may overlap: the table lists every site.`
  );
}

/** The tray's heading (D-06): "No acoustic position: {N} sites", "1 site" for one. N is computed, never typed. */
export function trayHeading(n: number): string {
  return `No acoustic position: ${pluralSites(n)}`;
}

/** The line under the tray's heading. */
export const TRAY_EXPLAINER = 'These sites have no embedding, so they cannot be placed by sound. Their locations are on the map.';

/** The tray when no site shown lacks an acoustic position. */
export const TRAY_EMPTY = 'Every site shown has an acoustic position.';

/** Announced after the switch to the sound lens: n sites are placed by sound, m have no acoustic position. */
export function soundAnnouncement(n: number, m: number): string {
  return `Sound layout. ${pluralSites(n)} placed by sound, ${m} without an acoustic position.`;
}

/** Announced after the switch back to the map. */
export const PLACE_ANNOUNCEMENT = 'Place layout.';

/** The plot's line when exactly one site is shown: one mark, no scale claims. */
export function oneSiteLine(id: string): string {
  return `One site: ${id}.`;
}

/** The mark layer's group name in the sound lens. */
export const SOUND_GROUP_LABEL = 'Sites placed by sound';
