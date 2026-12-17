/**
 * The dashed mark of a location-only site in lists (ATLAS-04, the MarkLayer encoding): ground fill, dashed ink
 * stroke, no status colour. Decorative: the words "Location only" beside it carry the meaning.
 */
export function LocationOnlyMark() {
  return (
    <svg width={16} height={16} viewBox="0 0 16 16" aria-hidden="true" focusable="false" className="shrink-0" data-dashed-mark="">
      <circle cx={8} cy={8} r={6} className="fill-ground stroke-ink" strokeWidth={2} strokeDasharray="3 2" />
    </svg>
  );
}
