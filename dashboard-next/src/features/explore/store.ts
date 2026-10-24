'use client';

import { create } from 'zustand';

/**
 * Transient UI state of the explore workspace (06-03). Everything a visitor would expect a copied link
 * to restore lives in the URL (url-state.ts) and never here: this store holds only what dies with the
 * tab: the live-region message, the inline notice, the hovered mark, a pending camera request, and the
 * state of the Inspector sheet and the filter sheet. Components read it through selectors.
 */

export type SheetSnap = 'peek' | 'half' | 'full';

/** A camera move a control asks the Atlas for; the Atlas consumes it (and ignores a seq it has already handled). */
export type CameraRequest =
  | { kind: 'fit-bounds'; bounds: [[number, number], [number, number]]; padding?: number; maxZoom?: number }
  | { kind: 'center'; center: [number, number]; zoom: number }
  | { kind: 'zoom-by'; delta: number };

export type SequencedCameraRequest = CameraRequest & { seq: number };

interface ExploreStore {
  /** The one polite live region's text. Setting the same text again does not re-announce it. */
  announcement: string;
  announce: (message: string) => void;
  /** An inline notice (an unknown id dropped from the URL), shown in the Inspector until the next selection. */
  notice: string | null;
  setNotice: (text: string | null) => void;
  /** The id of the mark or row under the pointer or keyboard, for the hover link between them. */
  hoveredId: string | null;
  setHovered: (id: string | null) => void;
  /** The latest camera request; `seq` increases on every request, so an identical request is a new one. */
  cameraRequest: SequencedCameraRequest | null;
  requestCamera: (request: CameraRequest) => void;
  /** Inspector bottom-sheet height on tablet and phone. */
  sheetSnap: SheetSnap;
  setSheetSnap: (snap: SheetSnap) => void;
  /** True once a selection has opened the sheet; later selections keep whatever height the visitor chose. */
  sheetOpenedOnce: boolean;
  markSheetOpened: () => void;
  /** The filter rail's sheet below 1280 px. */
  filtersOpen: boolean;
  setFiltersOpen: (open: boolean) => void;
}

export const useExploreStore = create<ExploreStore>((set) => ({
  announcement: '',
  announce: (message) => set({ announcement: message }),
  notice: null,
  setNotice: (text) => set({ notice: text }),
  hoveredId: null,
  setHovered: (id) => set({ hoveredId: id }),
  cameraRequest: null,
  requestCamera: (request) =>
    set((state) => ({ cameraRequest: { ...request, seq: (state.cameraRequest?.seq ?? 0) + 1 } })),
  sheetSnap: 'peek',
  setSheetSnap: (snap) => set({ sheetSnap: snap }),
  sheetOpenedOnce: false,
  markSheetOpened: () => set({ sheetOpenedOnce: true }),
  filtersOpen: false,
  setFiltersOpen: (open) => set({ filtersOpen: open }),
}));
