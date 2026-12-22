'use client';

import { createElement, useMemo } from 'react';
import type { ContractSite } from '@/features/contract';
import {
  SPECTROGRAM_SPEC,
  SourceLine,
  countryForSite,
  diffClips,
  excerptIdentity,
  type ClipFacts,
  useClipSpectrogram,
  type ClipSpectrogram,
  type CompareRowData,
  type SpectrogramCaption,
  type TransportClip,
} from '@/features/instrument';
import type { AudioExcerpt } from '@/lib/audio-manifest';
import { MAX_COMPARE, compareSlot } from './compare';
import { excerptForSite } from './recordings';

/**
 * The compare set as CompareDeck rows and transport clips (06-12), built like the fixtures' useCompareFixture
 * but for up to MAX_COMPARE members chosen by the visitor. Each member is the committed excerpt of its own
 * site (`excerptForSite`): a member with no excerpt is never given another site's audio. Every label,
 * definition, assigner, time and level is read from the manifest (excerptIdentity) and the dataset name in
 * each caption is the contract site's own.
 *
 * `useClipSpectrogram` is a hook, so the three calls are fixed; an absent member passes null and stays idle.
 * Each decoded clip is cached per URL, so a clip the Bench already drew is ready at once. Clips are memoised
 * on their buffers, so the transport's engine is rebuilt only when a member really changes.
 */

export interface CompareClips {
  /** One row per member, in slot order (A, B, C); a loading or error row until its clip and dataset name have arrived. */
  rows: CompareRowData[];
  /** The decoded clips for the transport, keyed by excerpt id (the deck matches them to `row.identity.clipId`). */
  clips: TransportClip[];
  /** What each member says about itself for the confounds block, in slot order; members with no excerpt are left out. */
  facts: ClipFacts[];
  /** Every member's clip has loaded and every dataset name is known. */
  ready: boolean;
  failed: boolean;
}

function captionFor(excerpt: AudioExcerpt, dataset: string): SpectrogramCaption {
  return {
    siteId: excerpt.site_id,
    dataset,
    recordedAt: excerpt.recorded_at_recorder_clock,
    durationS: excerpt.duration_s,
    sampleRateHz: excerpt.sample_rate_hz,
    fftSize: SPECTROGRAM_SPEC.fftSize,
  };
}

interface Member {
  siteId: string;
  excerpt: AudioExcerpt | undefined;
}

export function useCompareClips(ids: readonly string[], sites: readonly ContractSite[]): CompareClips {
  const key = ids.slice(0, MAX_COMPARE).join(',');
  const members = useMemo<Member[]>(
    () => (key === '' ? [] : key.split(',').map((siteId) => ({ siteId, excerpt: excerptForSite(siteId) }))),
    [key],
  );
  const a = useClipSpectrogram(members[0]?.excerpt?.url_path ?? null);
  const b = useClipSpectrogram(members[1]?.excerpt?.url_path ?? null);
  const c = useClipSpectrogram(members[2]?.excerpt?.url_path ?? null);
  const loaded: ClipSpectrogram[] = [a, b, c];

  const facts: ClipFacts[] = [];
  members.forEach((member, index) => {
    if (member.excerpt === undefined) return;
    const site = sites.find((candidate) => candidate.site_id === member.siteId);
    facts.push({
      slot: compareSlot(index),
      excerptId: member.excerpt.excerpt_id,
      siteId: member.siteId,
      country: site?.country ?? countryForSite(member.siteId),
      placeLabel: site?.location_label ?? null,
      lat: site?.latitude ?? null,
      lon: site?.longitude ?? null,
      recordedAt: member.excerpt.recorded_at_recorder_clock,
      datasetName: site?.dataset_name ?? null,
    });
  });

  // The facts that differ between the members mark the same fields in each row (semibold); with fewer than
  // two members there is nothing to differ from.
  const diff = facts.length >= 2 ? diffClips(facts) : undefined;
  const differs = diff && { place: diff.place.differs, date: diff.date.differs, time: diff.time.differs };

  const rows = members.map<CompareRowData>((member, index) => {
    const slot = compareSlot(index);
    const clip = loaded[index]!;
    const { excerpt } = member;
    // Cannot happen for a sanitised URL (cmp holds only recorded sites); an error row, never another site's audio.
    if (excerpt === undefined) return { slot, state: 'error' };
    const identity = excerptIdentity(excerpt);
    // Each row names its own source (LISTEN-02): dataset, site, recorded time, DOI and licence, under its well.
    const footer = createElement(SourceLine, { excerpt, withChip: true });
    if (clip.status === 'error') return { slot, identity, differs, footer, state: 'error' };
    // A missing dataset name is still loading: a well without its caption would show the recording with no provenance.
    const dataset = sites.find((site) => site.site_id === member.siteId)?.dataset_name;
    if (clip.status !== 'ready' || dataset === undefined) return { slot, state: 'loading' };
    return { slot, identity, matrix: clip.matrix, caption: captionFor(excerpt, dataset), differs, footer };
  });

  const clips = useMemo<TransportClip[]>(() => {
    const out: TransportClip[] = [];
    [a, b, c].forEach((clip, index) => {
      const excerpt = members[index]?.excerpt;
      if (excerpt !== undefined && clip.buffer && clip.samples && clip.sampleRate) {
        out.push({ id: excerpt.excerpt_id, buffer: clip.buffer, durationS: clip.samples.length / clip.sampleRate });
      }
    });
    return out;
  }, [members, a, b, c]);

  return {
    rows,
    clips,
    facts,
    ready: rows.length > 0 && rows.every((row) => row.state === undefined),
    failed: rows.some((row) => row.state === 'error'),
  };
}
