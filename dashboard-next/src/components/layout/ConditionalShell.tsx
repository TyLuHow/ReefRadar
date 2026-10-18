'use client';

import { usePathname } from 'next/navigation';
import { Navbar } from '@/components/Navbar';
import { Footer } from '@/components/layout/Footer';

/**
 * Hides Navbar and Footer on immersive routes like /experience, on the dev-only /dev routes
 * (the design-system fixtures render their own chrome and must not show the legacy shell) and on
 * the /explore workspace, which draws its own instrument header (06-01).
 */
export function ConditionalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // `/dev` exactly or under `/dev/` only: a bare startsWith('/dev') would also strip the shell from /developers.
  const isDevRoute = pathname === '/dev' || pathname.startsWith('/dev/');
  // Likewise `/explore` exactly or under `/explore/`: /exploration and /explorer keep the shell.
  const isExploreRoute = pathname === '/explore' || pathname.startsWith('/explore/');
  const isImmersive = pathname.startsWith('/experience') || isDevRoute || isExploreRoute;

  if (isImmersive) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar />
      <main className="flex-1">{children}</main>
      <Footer />
    </div>
  );
}
