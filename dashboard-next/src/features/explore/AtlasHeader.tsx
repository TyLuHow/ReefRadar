'use client';

import { Link2 } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Button } from '@/features/ui';
import { useExploreStore } from './store';
import { LINK_COPIED, LINK_COPY_FAILED, countLine } from './workspace-copy';

/**
 * AtlasHeader (06-03, UI-SPEC "Atlas header"): the strip over the Atlas, 60 high, `ground` with a 1 px
 * `rule` below. It is a plain group of labelled controls, not a toolbar, so each control keeps its own
 * tab stop. This plan holds its first two parts: the result count and Copy link. Plan 06-04 adds the
 * filtered count, 06-11 the view and lens toggles, and the camera controls follow.
 *
 * The count is computed from the contract's sites, never typed, and sits in a polite live region.
 * Copy link copies `location.href` (the URL is the whole view state), swaps its label to "Link copied"
 * for two seconds (a text swap, no motion) and announces the result through the workspace live region.
 */

export interface AtlasHeaderProps {
  /** Sites shown after the filters; undefined while the contract loads. */
  shown: number | undefined;
  /** Sites in the contract; undefined while the contract loads. */
  total: number | undefined;
  /** True while a filter is active (the count then reads "{k} of {n} sites"). */
  filtered?: boolean;
}

const COPIED_MS = 2000;

export function AtlasHeader({ shown, total, filtered = false }: AtlasHeaderProps) {
  const announce = useExploreStore((state) => state.announce);
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current);
    },
    [],
  );

  const copyLink = useCallback(async () => {
    try {
      // `navigator.clipboard` is absent outside a secure context; reading `.writeText` then throws, which lands below.
      await navigator.clipboard.writeText(window.location.href);
    } catch {
      announce(LINK_COPY_FAILED);
      return;
    }
    announce(LINK_COPIED);
    setCopied(true);
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = setTimeout(() => setCopied(false), COPIED_MS);
  }, [announce]);

  return (
    <div className="border-rule bg-ground flex h-(--size-atlas-header) shrink-0 items-center justify-between gap-4 border-b px-5">
      <p aria-live="polite" data-count-line="" className="font-data text-body font-semibold">
        {shown !== undefined && total !== undefined ? countLine(shown, total, filtered) : ''}
      </p>
      <div className="flex items-center gap-2">
        <Button variant="quiet" onPress={() => void copyLink()}>
          <Link2 size={16} strokeWidth={1.5} aria-hidden="true" />
          {copied ? 'Link copied' : 'Copy link'}
        </Button>
      </div>
    </div>
  );
}
