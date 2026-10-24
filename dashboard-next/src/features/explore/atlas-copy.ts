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

/** The mark layer's group name: sites at the sites level, clusters at the two hexagon levels. */
export function markGroupLabel(level: ZoomLevel): string {
  return level === 'sites' ? 'Sites on the map' : 'Clusters on the map';
}

/** Shown in the Atlas footer only while some mark is displaced from its true position. */
export const OFFSET_CAPTION = 'Marks close together are spread apart; a line points to each true position.';

/** Shown under the Atlas header when the basemap tiles fail; the marks stay drawn on the ground colour. */
export const TILES_FAILED = 'Map tiles could not be loaded. Sites are still shown.';
