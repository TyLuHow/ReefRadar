'use client';

/** RED stub (07-23): replaced by the real list in the next commit. */
export interface RecordingChooserProps {
  selectedId: string;
  onChoose: (excerptId: string) => void;
  placeOf?: (siteId: string) => string | undefined;
}

export function RecordingChooser(_props: RecordingChooserProps) {
  return null;
}
