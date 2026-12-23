'use client';

// recovered from the deployed bundle
// https://dashboard-next-indol-nu.vercel.app/_next/static/chunks/app/page-2432347ba7caadef.js
// (the module containing the "Loading samples..." / "More Samples" strings) on 2026-10-01
// per D-02, no source map published. SampleCard.tsx itself was confirmed byte-identical to the
// already-committed git copy — only this component and the two lib/types files were missing.

import { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import { SampleCard } from './SampleCard';
import { api } from '@/lib/api';
import { FALLBACK_SAMPLES, SAMPLE_STORIES } from '@/lib/samples';
import type { Sample, SampleStory } from '@/types';

// 01-18: keys match data/audio-manifest.json's gallery.stories (restoration_ladder,
// not the pre-manifest "restoration_timeline" key).
const STORY_ORDER = ['healthy_vs_degraded', 'restoration_ladder', 'geographic_diversity'];

export function SampleGallery() {
  const [samples, setSamples] = useState<Sample[]>([]);
  const [stories, setStories] = useState<Record<string, SampleStory>>({});
  const [loading, setLoading] = useState(true);
  const [playingId, setPlayingId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const data = await api.getSamples();
        if (!cancelled) {
          setSamples(data.samples);
          setStories(data.stories);
        }
      } catch {
        if (!cancelled) {
          setSamples(FALLBACK_SAMPLES);
          setStories(SAMPLE_STORIES);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handlePlay = useCallback((id: string) => setPlayingId(id), []);
  const handlePause = useCallback(() => setPlayingId(null), []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="text-body text-muted">
          Loading samples...
        </div>
      </div>
    );
  }

  const sampleById = new Map(samples.map((s) => [s.id, s]));
  const storiedIds = new Set(Object.values(stories).flatMap((story) => story.sample_ids));
  const moreSamples = samples.filter((s) => !storiedIds.has(s.id));

  return (
    <div className="space-y-16" data-testid="sample-gallery">
      {STORY_ORDER.map((key) => {
        const story = stories[key];
        if (!story) return null;
        const storySamples = story.sample_ids
          .map((id) => sampleById.get(id))
          .filter((s): s is Sample => !!s);
        if (storySamples.length === 0) return null;
        return (
          <section key={key} className="border-t border-rule-heavy pt-4">
            <div className="mb-6">
              <h2 className="type-display text-title mb-2">{story.title}</h2>
              <p className="text-body text-muted">
                {story.subtitle}
              </p>
            </div>
            <div className={`grid gap-x-6 gap-y-12 sm:grid-cols-2 ${storySamples.length === 2 ? '' : storySamples.length % 3 === 0 ? 'lg:grid-cols-3' : 'lg:grid-cols-4'}`}>
              {storySamples.map((sample) => (
                <div key={sample.id} className="snap-start">
                  <SampleCard
                    sample={sample}
                    cardKey={`${key}:${sample.id}`}
                    playingId={playingId}
                    onPlay={handlePlay}
                    onPause={handlePause}
                  />
                </div>
              ))}
            </div>
          </section>
        );
      })}

      {moreSamples.length > 0 && (
        <section className="border-t border-rule-heavy pt-4">
          <div className="mb-6">
            <h2 className="type-display text-title mb-2">More Samples</h2>
            <p className="text-body text-muted">
              Additional recordings from our reference library
            </p>
          </div>
          <div className="grid gap-x-6 gap-y-12 sm:grid-cols-2 lg:grid-cols-4">
            {moreSamples.map((sample) => (
              <div key={sample.id} className="snap-start">
                <SampleCard
                  sample={sample}
                  cardKey={`more:${sample.id}`}
                  playingId={playingId}
                  onPlay={handlePlay}
                  onPause={handlePause}
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <div className="">
        <Link
          href="/experience"
          className="inline-flex min-h-11 items-center text-body text-accent underline underline-offset-4"
        >
          Skip to analyzer →
        </Link>
      </div>
    </div>
  );
}
