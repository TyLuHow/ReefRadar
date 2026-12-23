'use client';

import { ClipPicture } from '@/features/reef-day';
import { useState } from 'react';
import { Play, Pause, ArrowLeft } from 'lucide-react';
import { GlassPanel, GlassButton } from '@/components/ui/glass';
import { LegacyBandToggles } from '@/components/audio/LegacyBandToggles';
import { sourceLineText } from '@/features/instrument';
import { CaveatsFooter } from './CaveatsFooter';
import { useDemoAudio } from './useDemoAudio';
import { demoPair } from '@/lib/audio-manifest';

interface DemoStateProps {
  onGoLanding: () => void;
  onGoCompare?: () => void;
}

function formatTime(s: number): string {
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${sec.toString().padStart(2, '0')}`;
}

export function DemoState({ onGoLanding, onGoCompare }: DemoStateProps) {
  const [activeTrack, setActiveTrack] = useState<'healthy' | 'degraded'>('healthy');

  const audio = useDemoAudio();
  const pair = demoPair();
  const [healthyDate, healthyTime] = [
    pair.a.recorded_at_recorder_clock.split('T')[0],
    pair.a.time_of_day_recorder_clock,
  ];
  const [degradedDate, degradedTime] = [
    pair.b.recorded_at_recorder_clock.split('T')[0],
    pair.b.time_of_day_recorder_clock,
  ];

  return (
    <div className="relative min-h-screen flex flex-col">
      <div className="relative z-10 flex items-center justify-between px-6 py-4">
        <GlassButton variant="ghost" href="/">
          <ArrowLeft className="w-4 h-4 mr-2" />
          Back
        </GlassButton>
        <div className="flex items-center gap-2">
          <span className="text-sm font-light text-bone">ReefRadar</span>
          <span className="w-2 h-2 rounded-full bg-ochre" />
        </div>
      </div>

      <div className="relative z-10 flex-1 flex flex-col lg:flex-row gap-6 px-6 pb-6 overflow-auto">
        {/* Left panel: playback controls */}
        <GlassPanel className="lg:w-80 shrink-0 p-6 space-y-5">
          <p className="mono">Demo Playback</p>

          <div className="flex items-center gap-3">
            <button
              onClick={audio.handlePlayPause}
              className="flex items-center justify-center w-12 h-12 rounded-full border-2 border-ochre text-ochre hover:bg-ochre/10"
              aria-label={audio.isPlaying ? 'Pause' : 'Play'}
            >
              {audio.isPlaying ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5 ml-0.5" />}
            </button>
            <span className="text-xs font-mono" style={{ color: 'var(--text-muted)' }}>
              {formatTime(audio.currentTime)} / {formatTime(audio.duration)}
            </span>
          </div>

          <div className="space-y-2">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Active Track</p>
            <div className="flex gap-2">
              <button
                onClick={() => { setActiveTrack('healthy'); audio.setCrossfade(0); }}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  activeTrack === 'healthy'
                    ? 'border-ochre text-ochre bg-ochre/10'
                    : 'border-white/10 text-bone/50'
                }`}
              >
                Healthy
              </button>
              <button
                onClick={() => { setActiveTrack('degraded'); audio.setCrossfade(1); }}
                className={`px-3 py-1.5 rounded-full text-xs border ${
                  activeTrack === 'degraded'
                    ? 'border-dusty-rose text-dusty-rose bg-dusty-rose/10'
                    : 'border-white/10 text-bone/50'
                }`}
              >
                Degraded
              </button>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Crossfade</p>
            <div className="flex items-center gap-3">
              <span className="text-xs" style={{ color: '#95daf7' }}>H</span>
              <input
                type="range"
                min="0"
                max="1"
                step="0.01"
                value={audio.crossfade}
                onChange={(e) => audio.setCrossfade(parseFloat(e.target.value))}
                className="flex-1 accent-ochre"
              />
              <span className="text-xs" style={{ color: '#d77540' }}>D</span>
            </div>
          </div>

          <div className="space-y-2">
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>Frequency Bands</p>
            <LegacyBandToggles selected={audio.activeBands} onToggle={audio.toggleBand} />
          </div>
        </GlassPanel>

        {/* Right panel: info */}
        <GlassPanel className="flex-1 p-6 space-y-5">
          <p className="mono">What You Are Hearing</p>
          <div className="space-y-4 text-sm" style={{ color: 'var(--text-secondary)' }}>
            <p>
              Two sites from the MARRS restoration dataset, not one reef changing over time.
              Both clips are unprocessed and not level-matched -- no gain or normalisation has
              been applied, so loudness differences may partly reflect recording conditions,
              not just reef condition.
            </p>
            <div className="space-y-6">
              <div className="flex items-start gap-2">
                <span className="w-2 h-2 mt-1.5 rounded-full shrink-0" style={{ backgroundColor: '#95daf7' }} />
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="text-bone font-medium">{pair.a.site_id}</span> -- recorded{' '}
                    {healthyDate} {healthyTime} (recorder clock, timezone unverified). Label
                    &ldquo;{pair.a.label?.label_original}&rdquo; assigned by MARRS: {pair.a.label?.label_definition}
                  </p>
                  <p
                    className="text-xs mt-1"
                    style={{ color: 'var(--text-muted)' }}
                    data-source-line=""
                    data-site={pair.a.site_id}
                  >
                    {sourceLineText(pair.a)}
                  </p>
                  <div className="mt-3">
                    <ClipPicture clipId={pair.a.excerpt_id} progress={audio.duration > 0 ? audio.currentTime / audio.duration : 0} />
                  </div>
                </div>
              </div>
              <div className="flex items-start gap-2">
                <span className="w-2 h-2 mt-1.5 rounded-full shrink-0" style={{ backgroundColor: '#d77540' }} />
                <div className="min-w-0 flex-1">
                  <p>
                    <span className="text-bone font-medium">{pair.b.site_id}</span> -- recorded{' '}
                    {degradedDate} {degradedTime} (recorder clock, timezone unverified). Label
                    &ldquo;{pair.b.label?.label_original}&rdquo; assigned by MARRS: {pair.b.label?.label_definition}
                  </p>
                  <p
                    className="text-xs mt-1"
                    style={{ color: 'var(--text-muted)' }}
                    data-source-line=""
                    data-site={pair.b.site_id}
                  >
                    {sourceLineText(pair.b)}
                  </p>
                  <div className="mt-3">
                    <ClipPicture clipId={pair.b.excerpt_id} progress={audio.duration > 0 ? audio.currentTime / audio.duration : 0} />
                  </div>
                </div>
              </div>
            </div>
            <p style={{ color: 'var(--text-dim)' }}>
              Toggle frequency bands to isolate that range of the audio. The pictures show each whole
              recording, brighter where it is stronger, on one fixed scale from 50 Hz up to 8 kHz.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-2">
            <GlassButton onClick={onGoLanding}>
              Upload Your Own Recording
            </GlassButton>
            {onGoCompare && (
              <GlassButton variant="ghost" onClick={onGoCompare}>
                Compare Locations
              </GlassButton>
            )}
            <GlassButton variant="ghost" href="/dashboard/map">
              Explore the reference sites on the map
            </GlassButton>
          </div>
        </GlassPanel>
      </div>

      <div className="relative z-10 px-6">
        <CaveatsFooter />
      </div>
    </div>
  );
}
