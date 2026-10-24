import { allExcerpts, type AudioExcerpt } from '@/lib/audio-manifest';

/**
 * Which sites have a committed recording (06-03, UI-SPEC "Table view" Recording column and "Bench").
 * Computed from the audio manifest, the one read path over data/audio-manifest.json: a site is
 * recorded exactly when the manifest holds at least one excerpt for it.
 */

let recorded: ReadonlySet<string> | undefined;

/** The site ids with at least one committed excerpt. */
export function recordedSiteIds(): ReadonlySet<string> {
  recorded ??= new Set(allExcerpts().map((excerpt) => excerpt.site_id));
  return recorded;
}

/** The excerpt the Bench plays for a site: the first by excerpt id, or undefined without a recording. */
export function excerptForSite(siteId: string): AudioExcerpt | undefined {
  return allExcerpts()
    .filter((excerpt) => excerpt.site_id === siteId)
    .sort((a, b) => (a.excerpt_id < b.excerpt_id ? -1 : a.excerpt_id > b.excerpt_id ? 1 : 0))[0];
}
