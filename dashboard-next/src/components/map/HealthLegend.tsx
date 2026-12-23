'use client';

import { STATUS_COLORS } from '@/types';

const LEGEND_ITEMS = [
  { label: 'Healthy', color: STATUS_COLORS.healthy },
  { label: 'Degraded', color: STATUS_COLORS.degraded },
  { label: 'Restored (Early)', color: STATUS_COLORS.restored_early },
  { label: 'Restored (Mid)', color: STATUS_COLORS.restored_mid },
  { label: 'Unknown', color: STATUS_COLORS.unknown },
];

interface HealthLegendProps {
  className?: string;
}

export function HealthLegend({ className }: HealthLegendProps) {
  return (
    <div
      className={className}
      style={{
        position: 'absolute',
        bottom: '24px',
        left: '16px',
        zIndex: 10,
        background: '#0b0d12',
        border: '1px solid #2b3240',
        borderRadius: 0,
        padding: '12px 16px',
      }}
    >
      <p
        className="text-xs font-semibold mb-2"
        style={{ color: 'var(--text-muted)' }}
      >
        Health Status
      </p>
      <div className="space-y-1.5">
        {LEGEND_ITEMS.map((item) => (
          <div key={item.label} className="flex items-center gap-2">
            <span
              className="w-2.5 h-2.5 rounded-full shrink-0"
              style={{ backgroundColor: item.color }}
            />
            <span className="text-xs" style={{ color: 'var(--text-primary)' }}>
              {item.label}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
