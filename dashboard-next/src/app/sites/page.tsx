'use client';

import { useState, useCallback } from 'react';
import dynamic from 'next/dynamic';
import { useLegacySitesResponse } from '@/features/contract';
import { SiteCard, SiteCardSkeleton } from '@/components/SiteCard';
import { SiteFilters } from '@/components/sites';
import { STATUS_COLORS, Site } from '@/types';
import { formatStatus } from '@/lib/utils';
import { deriveSiteStats, formatList } from '@/lib/site-stats';
import { Map, AlertCircle, Globe, Layers } from 'lucide-react';

// Dynamic import for the MapLibre map: it needs the browser (WebGL2), so no SSR
const WorldMap = dynamic(
  () => import('@/features/map').then((m) => m.WorldMap),
  {
    ssr: false,
    loading: () => (
      <div
        className="rounded-lg p-8 text-center h-[400px] flex items-center justify-center"
        style={{ background: '#12161e', border: '1px solid #2b3240' }}
      >
        <div className="animate-pulse">
          <Map className="w-16 h-16 text-ochre mx-auto mb-4 opacity-50" />
          <p style={{ color: 'var(--text-muted)' }}>Loading map...</p>
        </div>
      </div>
    ),
  }
);

export default function SitesPage() {
  // null until SiteFilters has reported (no filtering applied yet). An empty
  // array is a real result -- "no site matches" -- and must stay empty
  // (REVIEW WR-16: it used to fall back to showing every site).
  const [filteredSites, setFilteredSites] = useState<Site[] | null>(null);
  // Bumped to remount SiteFilters, which resets its own filter state.
  const [filterResetKey, setFilterResetKey] = useState(0);
  const [selectedSite, setSelectedSite] = useState<Site | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const {
    data: sitesData,
    isLoading,
    error,
    refetch,
  } = useLegacySitesResponse();

  // D-18/TRUTH-07: every count on this page is derived from /sites, not
  // hard-coded.
  const sites = sitesData?.sites || [];
  const displaySites = filteredSites ?? sites;
  const stats = deriveSiteStats(sitesData);
  const statusCounts = stats.byStatus;

  const handleFilteredSitesChange = useCallback((filtered: Site[]) => {
    setFilteredSites(filtered);
  }, []);

  const handleSiteClick = useCallback((site: Site) => {
    setSelectedSite(site);
    // Scroll to site card
    const element = document.getElementById(`site-${site.site_id}`);
    if (element) {
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });
      element.classList.add('ring-2', 'ring-ochre');
      setTimeout(() => {
        element.classList.remove('ring-2', 'ring-ochre');
      }, 2000);
    }
  }, []);

  return (
    <div
      className="min-h-screen"
      style={{ background: 'var(--bg-abyss)' }}
    >
      <div className="mx-auto max-w-[96rem] px-4 py-10 sm:px-6 lg:px-8 xl:px-12">
        {/* Header */}
        <div className="mb-10">
          <h1 className="hero-text mb-4" style={{ color: 'var(--text-primary)' }}>
            Reference Sites
          </h1>
          <p className="text-lg max-w-2xl" style={{ color: 'var(--text-secondary)' }}>
            Explore the reference reef sites used for acoustic comparison and health
            classification
          </p>
        </div>

        {/* Stats Cards -- every count derived from /sites (D-18); these cards
            (excluding Total) sum to Total, Unknown included. */}
        <dl className="mb-10 grid grid-cols-2 gap-x-8 gap-y-6 sm:grid-cols-3 lg:grid-cols-6">
          {(
            [
              ['Total Sites', stats.total, null],
              ['Healthy', statusCounts.healthy || 0, 'healthy'],
              ['Degraded', statusCounts.degraded || 0, 'degraded'],
              ['Restored (Early)', statusCounts.restored_early || 0, 'restored_early'],
              ['Restored (Mid)', statusCounts.restored_mid || 0, 'restored_mid'],
              ['Unknown', statusCounts.unknown || 0, 'unknown'],
            ] as const
          ).map(([label, value, status]) => (
            <div key={label} className="flex flex-col-reverse justify-end border-t-4 pt-3" style={{ borderColor: status ? STATUS_COLORS[status] : 'var(--text-primary)' }}>
              <dt className="text-base" style={{ color: 'var(--text-secondary)' }}>{label}</dt>
              <dd className="numeral-display">{value}</dd>
            </div>
          ))}
        </dl>

        {/* Interactive Map */}
        <div className="glass-panel p-6 mb-8">
          <h2 className="text-lg font-semibold mb-4 flex items-center" style={{ color: 'var(--text-primary)' }}>
            Global Distribution
          </h2>

          {isLoading ? (
            <div
              className="rounded-lg p-8 text-center h-[400px] flex items-center justify-center"
              style={{ background: '#12161e', border: '1px solid #2b3240' }}
            >
              <div className="animate-pulse">
                <Map className="w-16 h-16 text-ochre mx-auto mb-4 opacity-50" />
                <p style={{ color: 'var(--text-muted)' }}>Loading sites...</p>
              </div>
            </div>
          ) : (
            <WorldMap
              sites={displaySites}
              highlightedSites={selectedSite ? [selectedSite.site_id] : []}
              onSiteClick={handleSiteClick}
              height="400px"
              showLegend={true}
            />
          )}

          {/* Map Legend */}
          <div className="mt-4 pt-4" style={{ borderTop: '1px solid #2b3240' }}>
            <p className="text-base" style={{ color: 'var(--text-muted)' }}>
              Click on a marker to view site details.{' '}
              {sitesData
                ? `Reference sites span ${stats.countryCount} countries: ${formatList(stats.countries)}.`
                : 'Loading reference sites...'}
            </p>
          </div>
        </div>

        {/* Filters and Sites Grid in Two Columns */}
        <div className="grid lg:grid-cols-4 gap-8">
          {/* Filters Sidebar */}
          <div className="lg:col-span-1">
            {!isLoading && sites.length > 0 && (
              <SiteFilters
                key={filterResetKey}
                sites={sites}
                onFilteredSitesChange={handleFilteredSitesChange}
                className="sticky top-4"
              />
            )}
          </div>

          {/* Sites Grid */}
          <div className="lg:col-span-3">
            {/* Error State */}
            {error && (
              <div
                className="rounded-xl p-6 mb-8"
                style={{ background: 'rgba(215, 117, 64, 0.1)', border: '1px solid rgba(215, 117, 64, 0.3)' }}
              >
                <div className="flex items-start space-x-3">
                  <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" style={{ color: '#d77540' }} />
                  <div>
                    <p className="font-medium" style={{ color: '#d77540' }}>Failed to load sites</p>
                    <p className="text-sm mt-1" style={{ color: 'var(--text-muted)' }}>
                      {error instanceof Error ? error.message : 'An error occurred'}
                    </p>
                    <button
                      onClick={() => refetch()}
                      className="mt-3 text-sm font-medium underline text-ochre hover:text-pale-gold"
                    >
                      Try again
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* View Toggle */}
            <div className="flex items-center justify-between mb-6">
              <h2 className="text-xl font-semibold" style={{ color: 'var(--text-primary)' }}>
                All Sites
                {displaySites.length !== sites.length && (
                  <span className="text-sm font-normal ml-2" style={{ color: 'var(--text-muted)' }}>
                    ({displaySites.length} of {sites.length})
                  </span>
                )}
              </h2>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setViewMode('grid')}
                  className={`p-2 rounded-lg ${
                    viewMode === 'grid'
                      ? 'bg-ochre text-abyss'
                      : 'text-warm-gray hover:bg-white/5'
                  }`}
                  style={viewMode !== 'grid' ? { background: 'var(--glass-bg)' } : undefined}
                  title="Grid view"
                >
                  <Layers className="w-4 h-4" />
                </button>
              </div>
            </div>

            {isLoading ? (
              <div className="grid md:grid-cols-2 gap-6">
                {[...Array(4)].map((_, i) => (
                  <SiteCardSkeleton key={i} />
                ))}
              </div>
            ) : displaySites.length > 0 ? (
              <div className="grid md:grid-cols-2 gap-6">
                {displaySites.map((site) => (
                  <div
                    key={site.site_id}
                    id={`site-${site.site_id}`}
                    className="transition-all duration-300"
                  >
                    <SiteCard site={site} />
                  </div>
                ))}
              </div>
            ) : (
              <div
                className="text-center py-12 rounded-xl"
                style={{ background: 'var(--glass-bg)', border: '1px solid var(--glass-border)' }}
              >
                <Globe className="w-12 h-12 mx-auto mb-4" style={{ color: 'var(--text-dim)' }} />
                <p style={{ color: 'var(--text-muted)' }}>
                  {sites.length === 0
                    ? 'No reference sites available'
                    : 'No sites match your filters'}
                </p>
                {sites.length > 0 && displaySites.length === 0 && (
                  <button
                    onClick={() => {
                      setFilteredSites(null);
                      setFilterResetKey((k) => k + 1);
                    }}
                    className="mt-2 text-sm text-ochre hover:text-pale-gold font-medium"
                  >
                    Clear filters
                  </button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Data Source -- names every dataset actually present, not MARRS-only (D-18) */}
        <div className="mt-12 glass-panel p-6">
          <h3 className="font-semibold mb-3" style={{ color: 'var(--text-primary)' }}>Data Source</h3>
          <p className="text-sm" style={{ color: 'var(--text-secondary)' }}>
            {sitesData && stats.datasetNames.length > 0
              ? `Reference site data combines ${formatList(stats.datasetNames)} -- underwater acoustic recordings labelled by each dataset's own researchers.`
              : 'Loading reference site data sources...'}
          </p>
        </div>
      </div>
    </div>
  );
}
