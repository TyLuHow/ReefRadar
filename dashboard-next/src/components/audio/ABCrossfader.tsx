'use client';

import { useCallback } from 'react';
import { cn } from '@/lib/utils';

interface ABCrossfaderProps {
  /** 0 = fully healthy, 1 = fully degraded */
  value: number;
  onChange: (value: number) => void;
  /** Static caption for the left (value=0) endpoint clip -- does not change with slider position (D-16). */
  leftCaption: string;
  /** Static caption for the right (value=1) endpoint clip -- does not change with slider position (D-16). */
  rightCaption: string;
  className?: string;
}

export function ABCrossfader({ value, onChange, leftCaption, rightCaption, className }: ABCrossfaderProps) {
  const handleChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      onChange(parseFloat(e.target.value));
    },
    [onChange],
  );

  // Gradient stops: green (healthy) on left, red (degraded) on right
  const trackGradient =
    '#7a8492';

  return (
    <div className={cn('w-full', className)}>
      {/* Labels */}
      <div className="flex justify-between mb-1 text-xs font-semibold tracking-wide">
        <span style={{ color: '#95daf7' }}>Healthy</span>
        <span style={{ color: '#d77540' }}>Degraded</span>
      </div>

      {/* Slider */}
      <div className="relative">
        <input
          type="range"
          min={0}
          max={1}
          step={0.01}
          value={value}
          onChange={handleChange}
          aria-label="Crossfade between healthy and degraded reef audio"
          className="w-full h-2 rounded-full appearance-none cursor-pointer"
          style={{
            background: trackGradient,
            outline: 'none',
            WebkitAppearance: 'none',
          }}
        />
      </div>

      {/* Static endpoint captions -- do not change with slider position (D-16) */}
      <div className="mt-2 flex justify-between gap-4 text-xs" style={{ color: '#b9becb' }}>
        <p className="text-left">{leftCaption}</p>
        <p className="text-right">{rightCaption}</p>
      </div>

      <style jsx>{`
        input[type='range']::-webkit-slider-thumb {
          -webkit-appearance: none;
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #ffffff;
          border: 3px solid #161a22;
          box-shadow: 0 0 8px rgba(150, 169, 255, 0.5);
          cursor: grab;
          transition: box-shadow 0.15s ease;
        }
        input[type='range']::-webkit-slider-thumb:active {
          cursor: grabbing;
          box-shadow: 0 0 14px rgba(150, 169, 255, 0.8);
        }
        input[type='range']::-moz-range-thumb {
          width: 22px;
          height: 22px;
          border-radius: 50%;
          background: #ffffff;
          border: 3px solid #161a22;
          box-shadow: 0 0 8px rgba(150, 169, 255, 0.5);
          cursor: grab;
        }
        input[type='range']::-moz-range-track {
          background: transparent;
        }
      `}</style>
    </div>
  );
}
