'use client';

import Link from 'next/link';
import { useLegacySitesResponse } from '@/features/contract';
import { deriveSiteStats } from '@/lib/site-stats';

export default function DashboardHomePage() {
  const { data: sitesData } = useLegacySitesResponse();
  const stats = deriveSiteStats(sitesData);

  const destinations = [
    {
      href: '/dashboard/analyze',
      title: 'Analyze Audio',
      desc: 'Upload a recording to see which labelled reference reefs it most resembles',
    },
    {
      href: '/dashboard/compare',
      title: 'Audio Comparison',
      desc: 'Hear the difference between healthy and degraded reefs side by side',
    },
    {
      href: '/dashboard/map',
      title: 'Site Map',
      desc: 'Explore reference sites on an interactive map',
    },
    {
      href: '/sites',
      title: 'Reference Sites',
      desc: sitesData
        ? `Browse ${stats.total} reference sites across ${stats.countryCount} countries`
        : 'Browse the reference sites',
    },
  ];

  const quickStats = [
    { value: stats.total, label: 'Reference Sites' },
    { value: stats.countryCount, label: 'Countries' },
    { value: stats.labelCategoryCount, label: 'Dataset Label Categories' },
  ];

  return (
    <div className="mx-auto max-w-[96rem] px-4 py-10 sm:px-6 lg:px-8 xl:px-12">
      <h1 className="hero-text">Dashboard</h1>
      <p className="mt-4 max-w-2xl text-lg" style={{ color: 'var(--text-secondary)' }}>
        Acoustic similarity to labelled reference reefs: upload a recording, explore the reference sites, and compare
        recordings.
      </p>

      <div className="mt-12 grid gap-x-16 gap-y-12 lg:grid-cols-[1fr_2fr]">
        <div className="grid grid-cols-3 gap-6 lg:grid-cols-1">
          {quickStats.map((s) => (
            <div key={s.label}>
              <div className="numeral-display">{sitesData ? s.value : '—'}</div>
              <p className="mt-1 text-base" style={{ color: 'var(--text-secondary)' }}>
                {s.label}
              </p>
            </div>
          ))}
        </div>

        <ul>
          {destinations.map((d) => (
            <li key={d.href} className="border-t border-(--glass-border-bright) last:border-b">
              <Link href={d.href} className="group block py-6">
                <h2 className="heading text-3xl underline-offset-8 group-hover:underline">{d.title}</h2>
                <p className="mt-2 text-base" style={{ color: 'var(--text-secondary)' }}>
                  {d.desc}
                </p>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
