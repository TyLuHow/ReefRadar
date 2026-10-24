'use client';

import clsx from 'clsx';
import { useLayoutEffect, useRef } from 'react';
import { StatusMark, TooltipSurface, type HabitatStatus } from '@/features/ui';

/**
 * The label chip of a mark (06-07, D-09, UI-SPEC "Label chip"): the Tooltip's box, shown above a mark on
 * hover (after 300 ms) or keyboard focus, and never on touch. It is not a React Aria Tooltip: that needs a
 * focusable React Aria trigger, and this chip belongs to a plain button whose accessible name already says
 * everything, so the whole chip is `aria-hidden` and nothing is announced twice.
 *
 * It carries text only (the id, the status shape and word, and the dataset; or a place and its count): no
 * sound, no thumbnail. It sits inside the mark layer, `OFFSET` px above the mark's edge, flipped below the
 * mark when there is no room above, and clamped to the layer's bounds. Its only motion is an opacity change
 * on `--duration-base`, which computes to 0 under reduced motion.
 */

/** Gap (px) between a mark's edge and the chip. */
const OFFSET = 8;

export interface LabelChipProps {
  /** The text shown; React text only. */
  text: string;
  /** The mark's centre in the layer, in px. */
  x: number;
  y: number;
  /** Half the mark's side (px): how far its edge is from its centre. */
  clearance: number;
  visible: boolean;
  /** A site mark's status: draws the status shape ahead of the text. Absent for a hexagon. */
  status?: HabitatStatus;
}

export function LabelChip({ text, x, y, clearance, visible, status }: LabelChipProps) {
  const ref = useRef<HTMLDivElement>(null);

  // Position from the measured size: centred over the mark, above it when it fits, inside the layer.
  useLayoutEffect(() => {
    const element = ref.current;
    const layer = element?.parentElement;
    if (!element || !layer) return;
    const width = element.offsetWidth;
    const height = element.offsetHeight;
    const above = y - clearance - OFFSET - height;
    const top = above >= 0 ? above : y + clearance + OFFSET;
    const left = Math.min(Math.max(x - width / 2, 0), Math.max(layer.clientWidth - width, 0));
    const bottomEdge = Math.max(layer.clientHeight - height, 0);
    element.style.transform = `translate3d(${Math.round(left)}px, ${Math.round(Math.min(Math.max(top, 0), bottomEdge))}px, 0)`;
  }, [text, x, y, clearance, visible]);

  return (
    <div
      ref={ref}
      aria-hidden="true"
      data-label-chip=""
      data-visible={visible ? '' : undefined}
      className={clsx(
        'pointer-events-none absolute left-0 top-0 z-20 w-max max-w-[280px] transition-opacity duration-(--duration-base) ease-(--ease)',
        visible ? 'visible opacity-100' : 'invisible opacity-0',
      )}
    >
      <TooltipSurface>
        <span className="flex items-center gap-2">
          {status === undefined ? null : <StatusMark status={status} size={16} className="shrink-0" />}
          <span>{text}</span>
        </span>
      </TooltipSurface>
    </div>
  );
}
