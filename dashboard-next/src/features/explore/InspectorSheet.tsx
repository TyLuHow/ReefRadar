'use client';

import clsx from 'clsx';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { Dialog as RacDialog, DialogTrigger, Modal } from 'react-aria-components';
import type { ContractSite } from '@/features/contract';
import { Button, STATUS_LABELS, StatusMark, SurfaceModalOverlay } from '@/features/ui';
import { usePlaybackStopAnnouncer } from './Bench';
import { InspectorPanel } from './InspectorPanel';
import { focusElement, useFocusKeeper } from './focus';
import { useExploreStore, type SheetSnap } from './store';
import { useSelection } from './url-state';
import { InspectorPlaybackContext } from './views/SiteView';
import { PEEK_FAILED, PEEK_LOADING, peekLine, peekSelected } from './workspace-copy';

/**
 * InspectorSheet (06-13, UI-SPEC "Tablet and phone: Inspector bottom sheet (D-03)", N-2 and A-20): the Inspector below
 * 1024 px. A persistent bottom panel with three snaps, so the map stays usable:
 *
 * - Peek (56 high) and Half (50dvh) are a plain `<aside aria-label="Inspector">`: non-modal, never take focus, the
 *   map above stays interactive. Peek is one line (and an "Open details" button once a site is selected); Half
 *   holds the whole Inspector content, which scrolls inside the sheet.
 * - Full (the viewport minus the header) is a modal dialog: the same content inside the Phase 4 React Aria modal
 *   machinery (`SurfaceModalOverlay`, `Modal`, `Dialog`), so the focus trap, the hidden page behind it, Escape and
 *   the focus restore are not hand-rolled. It is titled by the Inspector heading and focus moves to that heading.
 *
 * The 44 high handle row is a drag area and an icon button ("Expand details" or "Collapse details", `aria-expanded`);
 * the button is the keyboard and switch-access path. Escape steps down one snap (Full to Half to Peek) and never
 * clears the selection. Closing Full returns focus to the handle button. The sheet is `absolute` inside the
 * workspace root (never `fixed`), so several workspaces can be embedded on one page.
 *
 * The Phase 4 `Sheet` stays modal and is used for the filters; this is the only draggable, non-modal panel.
 */

export const PEEK_HEIGHT_PX = 56;

const HANDLE_ATTR = 'data-sheet-handle';

const SNAP_HEIGHT: Record<SheetSnap, string> = {
  peek: 'h-14',
  half: 'h-[50dvh]',
  // Behind the Full dialog the sheet keeps its Peek height; the dialog draws the full-height panel above it.
  full: 'h-14',
};

const PANEL_RULE = 'border-t-(length:--rule-w-heavy) border-rule-heavy';

const SNAP_ORDER: readonly SheetSnap[] = ['peek', 'half', 'full'];

/** A drag must cover this share of the distance to the next snap before the sheet moves to it (UI-SPEC: 25%). */
export const DRAG_THRESHOLD = 0.25;
/** Movement (px) below which a press on the drag area is a tap, not a drag. */
const DRAG_SLOP_PX = 4;

/** The three snap heights in px: Peek, Half (50dvh) and Full (the viewport below the workspace header). */
export function snapHeights(root: HTMLElement | null): Record<SheetSnap, number> {
  const header = root?.parentElement?.firstElementChild;
  const top = header ? Math.max(0, Math.round(header.getBoundingClientRect().bottom)) : 0;
  return { peek: PEEK_HEIGHT_PX, half: Math.round(window.innerHeight * 0.5), full: Math.max(PEEK_HEIGHT_PX, window.innerHeight - top) };
}

/**
 * The snap a drag ends on. `dy` is the pointer's vertical travel in px (negative is up). The sheet moves to the next snap
 * in the direction of the drag once the travel exceeds 25% of the distance to it, and on to the one after when the travel
 * also exceeds that whole distance plus 25% of the next one; otherwise it returns to where it started.
 */
export function snapAfterDrag(from: SheetSnap, dy: number, heights: Record<SheetSnap, number>): SheetSnap {
  const step = dy < 0 ? 1 : -1;
  let index = SNAP_ORDER.indexOf(from);
  let remaining = Math.abs(dy);
  for (;;) {
    const next = SNAP_ORDER[index + step];
    if (next === undefined) return SNAP_ORDER[index]!;
    const distance = Math.abs(heights[next] - heights[SNAP_ORDER[index]!]);
    if (remaining <= distance * DRAG_THRESHOLD) return SNAP_ORDER[index]!;
    index += step;
    remaining -= distance;
  }
}

/** Pointer handlers for the drag area of a handle row. */
interface DragHandlers {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerMove: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
}

/** The handle button of the sheet that holds `root`, or null. */
function handleOf(root: HTMLElement | null): HTMLElement | null {
  return root?.querySelector<HTMLElement>(`[${HANDLE_ATTR}]`) ?? null;
}

interface HandleRowProps {
  snap: SheetSnap;
  onToggle: () => void;
  drag: DragHandlers;
  /** Shown in the drag area: the Peek line or the grab bar. */
  children?: ReactNode;
  /** Controls between the drag area and the handle button; they are outside the drag area so a press on them never drags. */
  trailing?: ReactNode;
}

function HandleRow({ snap, onToggle, drag, children, trailing }: HandleRowProps) {
  const full = snap === 'full';
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 ps-4 pe-1">
      {/* touch-action none keeps a vertical touch drag from scrolling the page; the pointer is captured while it lasts. */}
      <div data-sheet-drag="" {...drag} className="flex h-11 min-w-0 flex-1 touch-none items-center gap-3 select-none">
        {children}
      </div>
      {trailing}
      <Button
        variant="icon"
        aria-label={full ? 'Collapse details' : 'Expand details'}
        aria-expanded={full}
        data-sheet-handle=""
        onPress={onToggle}
      >
        {full ? <ChevronDown aria-hidden="true" size={20} /> : <ChevronUp aria-hidden="true" size={20} />}
      </Button>
    </div>
  );
}

/** The one-line Peek content. */
function PeekLine({ site, shown, failed }: { site: ContractSite | undefined; shown: number | undefined; failed: boolean }) {
  if (site === undefined) {
    return (
      <p data-testid="sheet-peek" className="text-body min-w-0 truncate">
        {shown !== undefined ? peekLine(shown) : failed ? PEEK_FAILED : PEEK_LOADING}
      </p>
    );
  }
  const word = STATUS_LABELS[site.status];
  return (
    <p data-testid="sheet-peek" className="text-body flex min-w-0 items-center gap-2">
      <span className="sr-only">{peekSelected(site.site_id, word)}</span>
      <span aria-hidden="true" className="font-data min-w-0 truncate">
        {site.site_id} ·
      </span>
      <StatusMark status={site.status} size={16} className="shrink-0" />
      <span aria-hidden="true" className="shrink-0 font-semibold">
        {word}
      </span>
    </p>
  );
}

/**
 * Sets up the Full dialog when it opens: it is as tall as the viewport below the workspace's own header (measured, because
 * the header is taller than one row where its links wrap), it is named by the Inspector heading, and focus moves to that
 * heading. The InspectorPanel labels its region by the heading's id, so the id is read from that region instead of being
 * threaded in.
 */
function useFullDialogSetup() {
  const dialogRef = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog === null) return;
    const region = dialog.querySelector<HTMLElement>('[role="region"][aria-labelledby]');
    const headingId = region?.getAttribute('aria-labelledby');
    const heading = headingId ? document.getElementById(headingId) : null;
    if (headingId) {
      dialog.setAttribute('aria-labelledby', headingId);
      dialog.setAttribute('aria-modal', 'true');
    }
    const header = document.querySelector('[data-inspector-sheet]')?.parentElement?.firstElementChild;
    const modal = dialog.parentElement;
    if (header && modal) modal.style.height = `calc(100dvh - ${Math.max(0, Math.round(header.getBoundingClientRect().bottom))}px)`;
    if (heading !== null) {
      heading.tabIndex = -1;
      heading.focus({ preventScroll: true });
    }
  }, []);
  return dialogRef;
}

function FullBody({ sites, snap, onToggle, drag }: { sites: readonly ContractSite[]; snap: SheetSnap; onToggle: () => void; drag: DragHandlers }) {
  const dialogRef = useFullDialogSetup();
  return (
    <RacDialog
      aria-label="Inspector"
      ref={(node) => {
        dialogRef.current = node;
      }}
      className="flex min-h-0 flex-1 flex-col outline-none"
    >
      <HandleRow snap={snap} onToggle={onToggle} drag={drag}>
        <GrabBar />
      </HandleRow>
      <div className="min-h-0 flex-1">
        <InspectorPanel sites={sites} />
      </div>
    </RacDialog>
  );
}

export interface InspectorSheetProps {
  /** Every contract site. */
  sites: readonly ContractSite[];
  /** How many sites pass the filters: the number in the Peek line. Undefined until the contract has loaded. */
  shown: number | undefined;
  /** The contract could not be loaded: the Peek line says so instead of a count. */
  failed?: boolean;
  /** The id of the sheet's `aside`, the target of the "Skip to Inspector" link. */
  id: string;
}

export function InspectorSheet({ sites, shown, failed = false, id }: InspectorSheetProps) {
  const snap = useExploreStore((state) => state.sheetSnap);
  const setSnap = useExploreStore((state) => state.setSheetSnap);
  const { siteId } = useSelection();
  const site = siteId === null ? undefined : sites.find((candidate) => candidate.site_id === siteId);
  const rootRef = useRef<HTMLElement>(null);
  const playback = usePlaybackStopAnnouncer(site?.site_id ?? null);

  // The content is mounted in one place per snap (Peek: none, Half: the aside, Full: the dialog), so a snap change ends
  // playback by the person's own act: nothing to announce when the selection later changes.
  const previousSnap = useRef(snap);
  useEffect(() => {
    const before = previousSnap.current;
    previousSnap.current = snap;
    if (before === snap) return;
    playback.reset();
    // Closing Full returns focus to the handle button (React Aria restores it too; this also covers a Full that a drag opened).
    if (before === 'full') handleOf(rootRef.current)?.focus({ preventScroll: true });
  }, [snap, playback]);

  // "Open details" goes away when it is pressed, and Escape on Half removes the content that had focus. Focus then goes
  // to the Inspector's heading when there is one to read, else to the handle button.
  const keeper = useFocusKeeper(() => {
    const root = rootRef.current;
    const headingId = root?.querySelector('[role="region"][aria-labelledby]')?.getAttribute('aria-labelledby');
    const heading = headingId ? document.getElementById(headingId) : null;
    if (heading !== null) focusElement(heading);
    else handleOf(root)?.focus({ preventScroll: true });
  });

  const expand = () => setSnap(snap === 'peek' ? 'half' : 'full');
  const stepDown = (current: SheetSnap): SheetSnap => (current === 'full' ? 'half' : 'peek');
  const toggle = () => (snap === 'full' ? setSnap('half') : expand());

  // Dragging the handle row (06-13, UI-SPEC "Tablet and phone"): the pointer is captured, the aside follows it directly (no
  // state, no frame loop), and on release the sheet snaps by direction with a 25% threshold. A drag only changes the snap:
  // it never selects or clears anything. Capture is released on up and on cancel.
  const drag = useRef<{ pointerId: number; startY: number; from: SheetSnap; fromHeight: number; moved: boolean } | null>(null);
  const finishDrag = (event: PointerEvent<HTMLElement>, cancelled: boolean) => {
    const current = drag.current;
    if (current === null || event.pointerId !== current.pointerId) return;
    drag.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    const root = rootRef.current;
    if (root !== null) {
      root.style.transition = '';
      root.style.height = '';
    }
    if (cancelled || !current.moved) return;
    const target = snapAfterDrag(current.from, event.clientY - current.startY, snapHeights(root));
    if (target !== current.from) setSnap(target);
  };
  const dragHandlers: DragHandlers = {
    onPointerDown: (event) => {
      if (event.button !== 0 || drag.current !== null) return;
      event.currentTarget.setPointerCapture(event.pointerId);
      const heights = snapHeights(rootRef.current);
      drag.current = { pointerId: event.pointerId, startY: event.clientY, from: snap, fromHeight: heights[snap === 'full' ? 'half' : snap], moved: false };
    },
    onPointerMove: (event) => {
      const current = drag.current;
      if (current === null || event.pointerId !== current.pointerId) return;
      const dy = event.clientY - current.startY;
      if (!current.moved && Math.abs(dy) < DRAG_SLOP_PX) return;
      current.moved = true;
      // Behind the Full dialog the aside is out of sight: only the release matters there.
      const root = rootRef.current;
      if (current.from === 'full' || root === null) return;
      const heights = snapHeights(root);
      root.style.transition = 'none';
      root.style.height = `${Math.min(heights.full, Math.max(PEEK_HEIGHT_PX, current.fromHeight - dy))}px`;
    },
    onPointerUp: (event) => finishDrag(event, false),
    onPointerCancel: (event) => finishDrag(event, true),
  };

  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    // Escape on Half steps down to Peek; Peek has nowhere lower to go. A nested control that already handled it (a popover) keeps it.
    if (event.key !== 'Escape' || event.defaultPrevented || snap !== 'half') return;
    event.preventDefault();
    setSnap(stepDown(snap));
  };

  return (
    <InspectorPlaybackContext.Provider value={playback}>
      <aside
        ref={rootRef}
        id={id}
        tabIndex={-1}
        aria-label="Inspector"
        data-inspector-sheet=""
        data-snap={snap}
        onKeyDown={onKeyDown}
        {...keeper}
        className={clsx(
          'bg-panel absolute inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden focus-visible:focus-ring-inset',
          'transition-[height] duration-(--duration-base) ease-(--ease)',
          PANEL_RULE,
          SNAP_HEIGHT[snap],
        )}
      >
        <HandleRow
          snap={snap}
          onToggle={toggle}
          drag={dragHandlers}
          trailing={
            snap === 'peek' && site !== undefined ? (
              <Button variant="quiet" onPress={() => setSnap('half')} className="shrink-0">
                Open details
              </Button>
            ) : null
          }
        >
          {snap === 'peek' ? <PeekLine site={site} shown={shown} failed={failed} /> : <GrabBar />}
        </HandleRow>
        {snap === 'half' ? (
          <div className="min-h-0 flex-1">
            <InspectorPanel sites={sites} />
          </div>
        ) : null}
      </aside>
      <DialogTrigger isOpen={snap === 'full'} onOpenChange={(open) => (open ? setSnap('full') : setSnap('half'))}>
        <SurfaceModalOverlay
          isDismissable={false}
          className="fixed inset-x-0 top-0 z-50 h-(--visual-viewport-height) transition-opacity duration-(--duration-base) ease-(--ease) data-entering:opacity-0 data-exiting:opacity-0"
        >
          <Modal
            className={clsx(
              'bg-panel text-ink font-body text-body absolute inset-x-0 bottom-0 flex h-[calc(100dvh-var(--size-atlas-header)-3px)] flex-col outline-none',
              'transition-[opacity,translate] duration-(--duration-base) ease-(--ease) data-entering:translate-y-6 data-entering:opacity-0 data-exiting:translate-y-6 data-exiting:opacity-0',
              PANEL_RULE,
            )}
          >
            <FullBody sites={sites} snap="full" onToggle={() => setSnap('half')} drag={dragHandlers} />
          </Modal>
        </SurfaceModalOverlay>
      </DialogTrigger>
    </InspectorPlaybackContext.Provider>
  );
}

/** The grab affordance of Half: a short rule, centred in the drag area. */
function GrabBar() {
  return <span aria-hidden="true" className="bg-rule-strong mx-auto block h-1 w-10 rounded-full" />;
}
