/**
 * The reef-day record: one real day (2022-09-08) of sound at the four South Sulawesi ladder sites,
 * one minute from the top of every hour, built by `scripts/build_reef_day.py` from the MARRS files
 * (figshare 29958062, CC BY 4.0) and served from /reef-day/20220908/. Nothing here is computed in the
 * browser except the drawing: levels, sun times and every number come from the manifest.
 */
import { useQuery } from '@tanstack/react-query';
import type { AudioExcerpt } from '@/lib/audio-manifest';
import type { HabitatStatus } from '@/features/ui';

export const REEF_DAY_MANIFEST_URL = '/reef-day/20220908/manifest.json';

export interface ReefDayHour {
  hour: number;
  recorded_at: string;
  source_file: string;
  source_sha256: string;
  source_seconds: number;
  url_path: string;
  excerpt_sha256: string;
  excerpt_offset_s: number;
  excerpt_s: number;
  excerpt_rms_dbfs: number;
  band_mean_db: { low: number; high: number };
  band_median_db: { low: number; high: number };
  gain_setting: string;
  /** The recorder's own thermometer, inside its case. Not the water. */
  recorder_temp_c: number;
}

export interface ReefDaySite {
  site_id: string;
  status: HabitatStatus;
  lat: number;
  lon: number;
  label: { label_original: string; label_definition: string; label_assigned_by: string };
  image: string;
  image_sha256: string;
  hours: ReefDayHour[];
}

export interface ReefDayManifest {
  schema: 'reef-day/1';
  day: string;
  utc_offset_hours: number;
  timezone_note: string;
  place: string;
  sun: { sunrise: string; sunset: string; method: string };
  citation: { dataset: string; title: string; authors: string; doi: string; licence: string; licence_url: string };
  axis: {
    frequency: { scale: 'mel'; formula: string; low_hz: number; high_hz: number; rows: number; row_0: 'highest' };
    time: { hours: number; columns_per_hour: number; each_hour: string };
    level: { db_min: number; db_max: number; steps: number; unit: string; fft: number; hop: number; window: string };
  };
  /** Notes on the record: what is seen in an hour, and what that rests on. */
  notes: { hour: number; text: string; basis: string }[];
  bands: Record<'low' | 'high', { low_hz: number; high_hz: number }>;
  sites: ReefDaySite[];
}

/** Type guard for the fields the picture and player read; anything else fails loudly, never silently. */
export function isReefDayManifest(value: unknown): value is ReefDayManifest {
  if (typeof value !== 'object' || value === null) return false;
  const v = value as Partial<ReefDayManifest>;
  return (
    v.schema === 'reef-day/1' &&
    Array.isArray(v.sites) &&
    v.sites.length > 0 &&
    v.sites.every((s) => Array.isArray(s.hours) && s.hours.length === 24 && typeof s.image === 'string') &&
    v.axis?.frequency?.scale === 'mel' &&
    typeof v.axis.frequency.rows === 'number' &&
    typeof v.axis?.time?.columns_per_hour === 'number'
  );
}

async function fetchManifest(): Promise<ReefDayManifest> {
  const response = await fetch(REEF_DAY_MANIFEST_URL);
  if (!response.ok) throw new Error(`The reef-day record could not be loaded (HTTP ${response.status}).`);
  const json: unknown = await response.json();
  if (!isReefDayManifest(json)) throw new Error('The reef-day record is not in the expected form.');
  return json;
}

export function useReefDayManifest() {
  return useQuery({ queryKey: ['reef-day', '20220908'], queryFn: fetchManifest, staleTime: Infinity });
}

/**
 * One hour as an `AudioExcerpt`, so the instrument's player, source line and reference label read it
 * like any committed excerpt. The excerpt is EXCERPT seconds of the hour's minute, copied unchanged.
 */
export function hourAsExcerpt(manifest: ReefDayManifest, site: ReefDaySite, hour: ReefDayHour): AudioExcerpt {
  const time = `${String(hour.hour).padStart(2, '0')}:00`;
  return {
    excerpt_id: `${site.site_id}_20220908_${String(hour.hour).padStart(2, '0')}00`,
    site_id: site.site_id,
    url_path: hour.url_path,
    source_file: hour.source_file,
    source_zip: `${site.site_id}.zip`,
    recorded_at_recorder_clock: hour.recorded_at,
    time_of_day_recorder_clock: time,
    timezone: `UTC+${manifest.utc_offset_hours} per file header`,
    offset_s: hour.excerpt_offset_s,
    duration_s: hour.excerpt_s,
    gain_db: 0,
    normalized: false,
    sample_rate_hz: 16000,
    bits_per_sample: 16,
    channels: 1,
    bytes: 0,
    sha256: hour.excerpt_sha256,
    rms_dbfs: hour.excerpt_rms_dbfs,
    label: { ...site.label, label_source: 'marrs', status: site.status },
  };
}
