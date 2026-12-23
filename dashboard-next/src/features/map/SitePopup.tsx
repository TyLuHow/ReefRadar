'use client';

import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import { Site, ReefStatus } from '@/types';
import { formatStatus } from '@/lib/utils';

const STATUS_DOT_COLORS: Record<ReefStatus, string> = {
  healthy: '#95daf7',
  degraded: '#d77540',
  restored_early: '#fac06d',
  restored_mid: '#2c95ca',
  unknown: '#a1a5ac',
};

interface SitePopupProps {
  site: Site;
  onClose: () => void;
}

export function SitePopup({ site, onClose }: SitePopupProps) {
  const dotColor = STATUS_DOT_COLORS[site.status] || '#888';
  // D-17/TRUTH-09: who assigned this site's label, from real API provenance
  // fields. Falls back to the bare status on older/fixture shapes.
  const assignedBy = site.label_assigned_by || site.label_source_name;
  const countryName =
    site.country === 'Indonesia'
      ? 'Indonesia'
      : site.country === 'Kenya'
        ? 'Kenya'
        : site.country || 'Unknown';

  // Dialog semantics (WR-03): focus moves to the close button when the popup opens, and Escape
  // closes it. The opener (list button) gets focus back from the owner in onClose.
  const closeRef = useRef<HTMLButtonElement | null>(null);
  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, [site.site_id]);

  return (
    <div
      role="dialog"
      aria-label={`Site details: ${site.site_id}`}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
      className="rounded-xl shadow-2xl overflow-hidden pointer-events-auto"
      style={{
        background: '#0b0d12',
        border: '1px solid #2b3240',
        backdropFilter: 'blur(12px)',
        width: '260px',
      }}
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 pt-3 pb-2">
        <h3
          className="text-sm font-bold tracking-wide"
          style={{ color: 'var(--text-primary)' }}
        >
          {countryName}{' '}
          <span style={{ color: 'var(--text-muted)' }}>/ {site.site_id}</span>
        </h3>
        <button
          ref={closeRef}
          type="button"
          onClick={onClose}
          className="p-1 rounded-md hover:bg-white/10 transition-colors"
          aria-label="Close popup"
        >
          <X className="w-4 h-4" style={{ color: 'var(--text-muted)' }} />
        </button>
      </div>

      {/* Body */}
      <div className="px-4 pb-4 space-y-2">
        {/* Status */}
        <div className="flex items-center gap-2">
          <span
            className="w-2.5 h-2.5 rounded-full shrink-0"
            style={{ backgroundColor: dotColor }}
          />
          <span className="text-xs font-medium" style={{ color: dotColor }}>
            {formatStatus(site.status)}
          </span>
        </div>

        {/* Label provenance (D-17/TRUTH-09) */}
        <div className="text-xs" style={{ color: 'var(--text-dim)' }}>
          {assignedBy
            ? `Label: ${site.label_original ?? formatStatus(site.status)} (assigned by ${assignedBy})`
            : `Label: ${formatStatus(site.status)}`}
        </div>

        {/* Coordinates */}
        {site.latitude !== undefined && site.longitude !== undefined && (
          <div className="text-xs" style={{ color: 'var(--text-dim)' }}>
            {site.latitude.toFixed(4)}, {site.longitude.toFixed(4)}
          </div>
        )}

        {/* Location */}
        {site.location && (
          <div className="text-xs" style={{ color: 'var(--text-dim)' }}>
            {site.location}
          </div>
        )}

        {/* Embedding status */}
        {site.has_embedding === false && (
          <div
            className="text-xs px-2 py-0.5 rounded-full inline-block mt-1"
            style={{
              color: 'rgba(185, 190, 203, 0.8)',
              background: 'rgba(185, 190, 203, 0.1)',
              border: '1px solid rgba(185, 190, 203, 0.2)',
            }}
          >
            Location only -- no audio data
          </div>
        )}
      </div>
    </div>
  );
}
