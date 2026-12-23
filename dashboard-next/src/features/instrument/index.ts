/**
 * The instrument's public surface (DS-05, 04-08). Application code imports from
 * '@/features/instrument' only. This barrel holds the layout primitives the expressive boards use
 * (RLabel, Stat, AccentBlock, BandSection) and re-exports the DSP core, so a consumer needs one
 * import path. Later plans add Transport, Spectrogram and the rest here.
 * Nothing under src/features may import '@/components' (the feature fence).
 */
export { RLabel } from './RLabel';
export type { RLabelKind, RLabelProps } from './RLabel';
export { Stat } from './Stat';
export type { StatProps } from './Stat';
export { AccentBlock } from './AccentBlock';
export type { AccentBlockProps } from './AccentBlock';
export { BandSection } from './BandSection';
export type { BandSectionProps } from './BandSection';
export { DataTable } from './DataTable';
export type { DataTableColumn, DataTableProps, DataTableSort, DataTableState } from './DataTable';
export { ProvenanceChip, provenanceChipText } from './ProvenanceChip';
export type { ProvenanceChipKind, ProvenanceChipProps } from './ProvenanceChip';
export { WhyPanel, WhyPanelBody, WhyPanelContent, WhyPanelSurface, whyPanelDataFromSite } from './WhyPanel';
export type { WhyPanelBodyProps, WhyPanelData, WhyPanelKind, WhyPanelProps, WhyPanelState, WhyPanelSurfaceProps } from './WhyPanel';
export { doiUrl, safeHttpsUrl } from './safe-url';
// 07-08: the source line (LISTEN-02), one component and its pure facts for every audio surface.
export { NOT_RECORDED, formatRecorderTime, recorderClockNote, sourceLineFacts, sourceLineFactsFrom, sourceLineText, sourceLineTextFrom, whyPanelDataFromExcerpt } from './source-line';
export type { SourceLineFacts } from './source-line';
export { ReferenceLabelCluster } from './ReferenceLabelCluster';
export type { ReferenceLabelClusterProps } from './ReferenceLabelCluster';
export { SourceLine } from './SourceLine';
export type { SourceLineProps, SourceLineTone } from './SourceLine';
export * from './dsp';
export { SCROLL_PLAYHEAD_FRACTION, backingStoreSize, frequencyTicks, playheadX, scrollSourceRect, timeTickStep, timeTicks } from './playhead';
export type { PlayMode, SourceRect } from './playhead';
export { clearClipCache, isClipPath, loadClip, useClipSpectrogram } from './useClipSpectrogram';
export type { ClipSpectrogram, LoadedClip } from './useClipSpectrogram';
export { ColourBar, formatDb } from './ColourBar';
export type { ColourBarProps } from './ColourBar';
export { DIMMED_CAPTION, PLAYING_RANGE_OPACITY, Spectrogram, playingRangeCover, spectrogramCaption } from './Spectrogram';
export type {
  SpectrogramBand,
  SpectrogramCaption,
  SpectrogramHandle,
  SpectrogramProps,
  SpectrogramState,
  SpectrogramVariant,
} from './Spectrogram';
export { WAVEFORM_RANGE, Waveform, waveformEnvelope } from './Waveform';
export type { WaveformProps } from './Waveform';
export { BUTTERWORTH4_Q_DB, UnequalLengthError, buildBandGraph, createAudioEngine, equalPowerGains, isAudioSupported, mixGainsN } from './audio-engine';
export type { AudioEngine, AudioEngineOptions, BandGraph, PlayOptions } from './audio-engine';
// 07-01: the one band table (LISTEN-04).
export { BAND_TABLE, bandEdgesForSelection } from './band-table';
export type { BandEdges, BandId, BandTableEntry } from './band-table';
export { createPlayheadClock } from './playhead-clock';
export type { PlayheadClock, PlayheadClockOptions } from './playhead-clock';
export { BLOCKED_AFTER_MS, STEP_SECONDS, useTransport } from './useTransport';
export { nowPlaying, useNowPlaying } from './now-playing';
export type { TransportClip, TransportController, TransportStatus, UseTransportOptions } from './useTransport';
export { Transport, formatClock, formatScrubText, transportKeyAction } from './Transport';
export type {
  TransportDisplayStatus,
  TransportKeyAction,
  TransportProps,
  TransportSize,
  TransportTone,
} from './Transport';
export { BandToggle, bandLimitReason, formatBandRange, isBandAboveLimit } from './BandToggle';
export type { BandDefinition, BandToggleProps, BandToggleState } from './BandToggle';
// 07-10: the band controls every playback surface reuses, the region notes and the no-Web-Audio player.
export { BAND_LEVEL_NOTE, BAND_NOTES_SUMMARY, BandControls, LAST_BAND_NOTE, bandGapSentence, bandName, playingLine } from './BandControls';
export type { BandControlsProps } from './BandControls';
export { RegionNotes } from './RegionNotes';
export type { RegionNotesProps } from './RegionNotes';
export { REGION_SOURCES, regionIdForSite } from './region-sources';
export type { RegionId } from './region-sources';
export { NO_WEB_AUDIO_NOTE, NativeAudioFallback } from './NativeAudioFallback';
export type { NativeAudioFallbackProps } from './NativeAudioFallback';
export {
  WINDOW_DENSE_PX,
  WindowCell,
  WindowStrip,
  energyOpacity,
  isDenseStrip,
  readingOpacity,
  windowCellKind,
  windowLegend,
  windowOptionName,
  windowSummary,
  windowTooltipText,
} from './WindowStrip';
export type { WindowCellData, WindowCellKind, WindowReading, WindowStripProps, WindowStripState } from './WindowStrip';
// 04-17
export { ProbabilityBar } from './ProbabilityBar';
export type {
  ProbabilityBarModelCard,
  ProbabilityBarProps,
  ProbabilityBarReference,
  ProbabilityBarState,
} from './ProbabilityBar';
export { Legend } from './Legend';
export type { LegendEvidence, LegendProps, LegendState } from './Legend';
export { StatusBand } from './StatusBand';
export type { StatusBandProps, StatusBandState } from './StatusBand';
// 04-16: comparison maths and the A/B crossfader.
export { DIMMED_OPACITY, LENGTH_TOLERANCE_S, dbToLinear, durationsMatch, formatGain, formatMix, formatMix3, levelMatchGains, specsMatch, stopFor, wellOpacity, wellOpacityN } from './compare-math';
export type { MixLetters } from './compare-math';
export { CROSSFADER_PAGE_STEP, CROSSFADER_STEP, Crossfader } from './Crossfader';
export type { CrossfaderProps } from './Crossfader';
// 04-16: CompareRow and CompareDeck.
export { CompareRow, levelLine, recordedLine } from './CompareRow';
export type { CompareRowData, CompareRowDiffers, CompareRowIdentity, CompareRowProps, CompareRowState, CompareSlot } from './CompareRow';
export { CompareDeck } from './CompareDeck';
export type { CompareDeckProps } from './CompareDeck';
// 06-12: manifest excerpt -> CompareRow identity (moved from the fixtures parts).
export { excerptIdentity, excerptStatus } from './excerpt-identity';
// 04-16: ClipCard.
export { ClipCard, clipCardPlaceLine } from './ClipCard';
export type { ClipCardProps, ClipCardState } from './ClipCard';
// 04-21: composition parts.
export { haversineKm } from './geo';
export type { LatLon } from './geo';
export { INSTRUMENT_DESTINATIONS, INSTRUMENT_HREFS, InstrumentHeader, contractChipText } from './InstrumentHeader';
export type { InstrumentDestination, InstrumentHeaderProps } from './InstrumentHeader';
export { AttributionFooter } from './AttributionFooter';
export type { AttributionFooterProps } from './AttributionFooter';
// 07-24: the confounds of a comparison (LISTEN-07), one pure diff and one block for every compare surface.
export { CLOSING_LINE, TIMEZONE_LINE, confoundLines, countryForSite, diffClips, formatDistance } from './confounds';
export type { ClipFacts, ConfoundDimension, ConfoundLine, ConfoundPlace, ConfoundsResult } from './confounds';
export { ConfoundsBlock } from './ConfoundsBlock';
export type { ConfoundsBlockProps } from './ConfoundsBlock';
