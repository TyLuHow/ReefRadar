'use client';

import clsx from 'clsx';
import { ChevronDown, ChevronUp } from 'lucide-react';
import { useEffect, useRef, type KeyboardEvent, type ReactNode } from 'react';
import { Dialog as RacDialog, DialogTrigger, Modal } from 'react-aria-components';
import type { ContractSite } from '@/features/contract';
import { Button, STATUS_LABELS, StatusMark, SurfaceModalOverlay } from '@/features/ui';
import { usePlaybackStopAnnouncer } from './Bench';
import { InspectorPanel } from './InspectorPanel';
import { useExploreStore, type SheetSnap } from './store';
import { useSelection } from './url-state';
import { InspectorPlaybackContext } from './views/SiteView';
import { peekLine, peekSelected } from './workspace-copy';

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

/** The handle button of the sheet that holds `root`, or null. */
function handleOf(root: HTMLElement | null): HTMLElement | null {
  return root?.querySelector<HTMLElement>(`[${HANDLE_ATTR}]`) ?? null;
}

function HandleRow({ snap, onToggle, children }: { snap: SheetSnap; onToggle: () => void; children?: ReactNode }) {
  const full = snap === 'full';
  return (
    <div className="flex h-11 shrink-0 items-center gap-2 ps-4 pe-1">
      <div data-sheet-drag="" className="flex h-11 min-w-0 flex-1 items-center gap-3 touch-none">
        {children}
      </div>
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
function PeekLine({ site, shown, onOpen }: { site: ContractSite | undefined; shown: number; onOpen: () => void }) {
  if (site === undefined) {
    return (
      <p data-testid="sheet-peek" className="text-body min-w-0 truncate">
        {peekLine(shown)}
      </p>
    );
  }
  const word = STATUS_LABELS[site.status];
  return (
    <>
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
      <Button variant="quiet" onPress={onOpen} className="shrink-0">
        Open details
      </Button>
    </>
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

function FullBody({ sites, snap, onToggle }: { sites: readonly ContractSite[]; snap: SheetSnap; onToggle: () => void }) {
  const dialogRef = useFullDialogSetup();
  return (
    <RacDialog
      aria-label="Inspector"
      ref={(node) => {
        dialogRef.current = node;
      }}
      className="flex min-h-0 flex-1 flex-col outline-none"
    >
      <HandleRow snap={snap} onToggle={onToggle} />
      <div className="min-h-0 flex-1">
        <InspectorPanel sites={sites} />
      </div>
    </RacDialog>
  );
}

export interface InspectorSheetProps {
  /** Every contract site. */
  sites: readonly ContractSite[];
  /** How many sites pass the filters: the number in the Peek line. */
  shown: number;
  /** The id of the sheet's `aside`, the target of the "Skip to Inspector" link. */
  id: string;
}

export function InspectorSheet({ sites, shown, id }: InspectorSheetProps) {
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

  const expand = () => setSnap(snap === 'peek' ? 'half' : 'full');
  const stepDown = (current: SheetSnap): SheetSnap => (current === 'full' ? 'half' : 'peek');
  const toggle = () => (snap === 'full' ? setSnap('half') : expand());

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
        className={clsx(
          'bg-panel absolute inset-x-0 bottom-0 z-30 flex flex-col overflow-hidden focus-visible:focus-ring-inset',
          'transition-[height] duration-(--duration-base) ease-(--ease)',
          PANEL_RULE,
          SNAP_HEIGHT[snap],
        )}
      >
        <HandleRow snap={snap} onToggle={toggle}>
          {snap === 'peek' ? <PeekLine site={site} shown={shown} onOpen={() => setSnap('half')} /> : <GrabBar />}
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
            <FullBody sites={sites} snap="full" onToggle={() => setSnap('half')} />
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
