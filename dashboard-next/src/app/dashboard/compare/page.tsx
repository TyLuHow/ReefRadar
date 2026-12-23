'use client';

import { AudioCompare } from '@/components/audio/AudioCompare';
import { CaveatsBanner } from '@/components/dashboard/CaveatsBanner';
import { demoPair } from '@/lib/audio-manifest';

export default function ComparePage() {
  const pair = demoPair();
  return (
    <div
      className="min-h-screen"
      style={{ background: 'var(--bg-abyss)' }}
    >
      <div className="mx-auto max-w-[96rem] px-4 py-10 sm:px-6 lg:px-8 xl:px-12 space-y-8">
        {/* Page header */}
        <div className="space-y-4">
          <h1
            className="hero-text"
            style={{ color: '#f6f3ec' }}
          >
            Audio Comparison
          </h1>
          <p className="text-lg max-w-2xl" style={{ color: '#b9becb' }}>
            Two real coral reef recordings from the MARRS dataset, same
            location, same recorder-clock time of day. Use the crossfader to
            blend between them while watching their spectrograms in real time.
          </p>
        </div>

        {/* Full-size AudioCompare */}
        <AudioCompare compact={false} />

        {/* Explanation card */}
        <div
          className="glass-panel space-y-3 py-6"
        >
          <h2 className="text-lg font-semibold" style={{ color: '#f6f3ec' }}>
            What am I hearing?
          </h2>
          <div className="space-y-2 text-sm" style={{ color: '#b9becb' }}>
            <p>
              <strong style={{ color: '#95daf7' }}>{pair.a.site_id}</strong>{' '}
              -- labelled &ldquo;{pair.a.label?.label_original}&rdquo; by MARRS:{' '}
              {pair.a.label?.label_definition}
            </p>
            <p>
              <strong style={{ color: '#d77540' }}>{pair.b.site_id}</strong>{' '}
              -- labelled &ldquo;{pair.b.label?.label_original}&rdquo; by MARRS:{' '}
              {pair.b.label?.label_definition}
            </p>
            <p>
              Both clips are unprocessed and not level-matched -- no gain or
              normalisation has been applied, so loudness differences may
              partly reflect recording conditions, not just reef condition.
            </p>
          </div>
        </div>

        {/* Caveats */}
        <CaveatsBanner defaultExpanded={false} />
      </div>
    </div>
  );
}
