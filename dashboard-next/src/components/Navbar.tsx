'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Menu, X } from 'lucide-react';
import { cn } from '@/lib/utils';

const navItems = [
  { href: '/experience', label: 'Experience' },
  { href: '/dashboard', label: 'Dashboard' },
  { href: '/dashboard/analyze', label: 'Analyze' },
  { href: '/dashboard/map', label: 'Map' },
  { href: '/dashboard/compare', label: 'Compare' },
  { href: '/sites', label: 'Sites' },
  { href: '/about', label: 'About' },
];

/**
 * PERF-06: the navbar uses a fixed high-contrast palette; do not bind it to dynamic theme tokens.
 * The wordmark is type, not a logo, and the current page is underlined, as in the instrument header.
 */
function isCurrent(pathname: string, href: string): boolean {
  if (href === '/dashboard') return pathname === '/dashboard' || pathname === '/dashboard/';
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function Navbar() {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <nav aria-label="Main" className="sticky top-0 z-50 border-b border-[#2b3240] bg-abyss text-bone">
      <div className="flex h-16 items-center justify-between px-4 sm:px-6 lg:px-8 xl:px-12">
        <Link href="/" className="font-(family-name:--font-newsreader-roman) text-[1.75rem] leading-none font-semibold text-bone">
          ReefRadar
        </Link>

        <div className="hidden items-center gap-6 md:flex">
          {navItems.map(({ href, label }) => {
            const current = isCurrent(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'inline-flex min-h-11 items-center text-base underline-offset-8 hover:underline',
                  current ? 'font-semibold text-bone underline decoration-2' : 'text-[#c9ceda] hover:text-bone',
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          className="flex size-11 items-center justify-center text-bone md:hidden"
          aria-label="Toggle menu"
          aria-expanded={mobileOpen}
        >
          {mobileOpen ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>

      {mobileOpen && (
        <div className="border-t border-[#2b3240] bg-abyss px-4 pb-4 md:hidden">
          {navItems.map(({ href, label }) => {
            const current = isCurrent(pathname, href);
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setMobileOpen(false)}
                aria-current={current ? 'page' : undefined}
                className={cn(
                  'flex min-h-14 items-center border-b border-[#2b3240] text-base underline-offset-8',
                  current ? 'font-semibold text-bone underline decoration-2' : 'text-[#c9ceda]',
                )}
              >
                {label}
              </Link>
            );
          })}
        </div>
      )}
    </nav>
  );
}
