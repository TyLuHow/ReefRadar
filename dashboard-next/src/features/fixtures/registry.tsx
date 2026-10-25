import type { ComponentType } from 'react';
import type { FixtureGroup, FixtureSectionMeta } from './parts/FixtureSection';
import { BAND_TOGGLE_META, BandToggleSection } from './sections/BandToggleSection';
import { BUTTON_META, ButtonSection } from './sections/ButtonSection';
import { COMMAND_PALETTE_META, CommandPaletteSection } from './sections/CommandPaletteSection';
import { DATA_TABLE_META, DataTableSection } from './sections/DataTableSection';
import { DIALOG_META, DialogSection } from './sections/DialogSection';
import { LISTBOX_META, ListboxSection } from './sections/ListboxSection';
import { NUMERALS_META, NumeralsSection } from './sections/NumeralsSection';
import { PROVENANCE_META, ProvenanceSection } from './sections/ProvenanceSection';
import { SHEET_META, SheetSection } from './sections/SheetSection';
import { SLIDER_META, SliderSection } from './sections/SliderSection';
import { SPECTROGRAM_META, SpectrogramSection } from './sections/SpectrogramSection';
import { SPECTROGRAM_SCALE_META, SpectrogramScaleSection } from './sections/SpectrogramScaleSection';
import { STATES_META, StatesSection } from './sections/StatesSection';
import { STATUS_PALETTE_META, StatusPaletteSection } from './sections/StatusPaletteSection';
import { TABLE_META, TableSection } from './sections/TableSection';
import { TOGGLE_GROUP_META, ToggleGroupSection } from './sections/ToggleGroupSection';
import { TOKENS_META, TokensSection } from './sections/TokensSection';
import { TOOLTIP_META, TooltipSection } from './sections/TooltipSection';
import { TRANSPORT_META, TransportSection } from './sections/TransportSection';
import { WINDOW_STRIP_META, WindowStripSection } from './sections/WindowStripSection';
// 04-18
import { LEGEND_META, LegendSection } from './sections/LegendSection';
import { PROBABILITY_BAR_META, ProbabilityBarSection } from './sections/ProbabilityBarSection';
import { STATUS_BAND_META, StatusBandSection } from './sections/StatusBandSection';
// 04-19
import { STRIP_PLOT_META, StripPlotSection } from './sections/StripPlotSection';
// 04-20
import { TOKEN_PROBE_META, TokenProbeSection } from './sections/TokenProbeSection';
// 04-16
import { COMPARE_META, CompareSection } from './sections/CompareSection';
import { CLIP_CARD_META, ClipCardSection } from './sections/ClipCardSection';
// 04-21
import { MOTION_META, MotionSection } from './sections/MotionSection';
import { COMPOSITION_INSPECTOR_META, CompositionInspector } from './sections/CompositionInspector';
import { COMPOSITION_LISTEN_META, CompositionListen } from './sections/CompositionListen';
import { COMPOSITION_COMPARE_META, CompositionCompare } from './sections/CompositionCompare';
import { COMPOSITION_EXPLORE_META, CompositionExplore } from './sections/CompositionExplore';
// 06-15
import { EXPLORE_WORKSPACE_META, ExploreWorkspaceSection } from './sections/ExploreWorkspaceSection';

/**
 * The /dev/fixtures sections in UI-SPEC "Section order". Every primitive plan appends its section
 * here and its slug to slugs.ts, in that order; tests/unit/fixtures-registry.test.ts keeps both
 * lists equal and in order.
 */
export interface FixtureSectionDef {
  slug: string;
  title: string;
  group: FixtureGroup;
  kind: string;
  Component: ComponentType;
}

function define({ slug, title, group, kind }: FixtureSectionMeta, Component: ComponentType): FixtureSectionDef {
  return { slug, title, group, kind, Component };
}

export const FIXTURE_SECTIONS: readonly FixtureSectionDef[] = [
  define(TOKENS_META, TokensSection),
  define(STATUS_PALETTE_META, StatusPaletteSection),
  define(SPECTROGRAM_SCALE_META, SpectrogramScaleSection),
  define(BUTTON_META, ButtonSection),
  define(DIALOG_META, DialogSection),
  define(SHEET_META, SheetSection),
  define(LISTBOX_META, ListboxSection),
  define(TABLE_META, TableSection),
  define(SLIDER_META, SliderSection),
  define(TOGGLE_GROUP_META, ToggleGroupSection),
  define(TOOLTIP_META, TooltipSection),
  define(COMMAND_PALETTE_META, CommandPaletteSection),
  define(TRANSPORT_META, TransportSection),
  define(SPECTROGRAM_META, SpectrogramSection),
  define(WINDOW_STRIP_META, WindowStripSection),
  define(BAND_TOGGLE_META, BandToggleSection),
  // 04-16
  define(COMPARE_META, CompareSection),
  define(PROVENANCE_META, ProvenanceSection),
  define(STRIP_PLOT_META, StripPlotSection), // 04-19
  // 04-18 (UI-SPEC order: probability-bar, data-table, legend, status-band)
  define(PROBABILITY_BAR_META, ProbabilityBarSection),
  define(DATA_TABLE_META, DataTableSection),
  // 04-18
  define(LEGEND_META, LegendSection),
  define(STATUS_BAND_META, StatusBandSection),
  // 04-16
  define(CLIP_CARD_META, ClipCardSection),
  define(STATES_META, StatesSection),
  define(NUMERALS_META, NumeralsSection),
  // 04-21
  define(MOTION_META, MotionSection),
  define(COMPOSITION_INSPECTOR_META, CompositionInspector),
  define(COMPOSITION_LISTEN_META, CompositionListen),
  define(COMPOSITION_COMPARE_META, CompositionCompare),
  define(COMPOSITION_EXPLORE_META, CompositionExplore),
  define(EXPLORE_WORKSPACE_META, ExploreWorkspaceSection), // 06-15
  define(TOKEN_PROBE_META, TokenProbeSection), // 04-20
];
