# Phase 6 design-gate board (D-04)

Throwaway static mockups: the Atlas default beside the four structural alternatives from
`.planning/research/INSPIRATION-TEARDOWN.md` (Sound-space First, Specimen Drawer, The Score,
Investigation Docket), plus the Atlas default in the Nocturne and Poster token sets. Open
`index.html`. The Atlas layout is the build target unless the owner picks an alternative at the
Phase 6 review (06-18).

Every site, count, status label and assigner, variance percentage, nearest-site rank and
spectrogram is computed from `contracts/bucket` (`contract/v2.json`, `v1/sites.json`,
`v1/embeddings.f32`) and the committed excerpts in `dashboard-next/public/audio/marrs`. Numbers go
through a computed-value table in the generator and are wrapped in `<data data-computed="...">`.

## Regenerate and check

From the repo root (needs `npm ci` in `dashboard-next` and Node 22.18 or newer; the generator
imports the app's own `status-shapes.ts` and `spec.ts`):

```
node .planning/phases/06-instrument-shell-atlas/mockups/build-gate-board.mjs
node .planning/phases/06-instrument-shell-atlas/mockups/build-gate-board.mjs --check
```

Flags: `--only <board>` (one board), `--no-capture` (write HTML only). `--check` re-renders every page
in memory and fails on any byte difference, any value that disagrees with a fresh recomputation, a
banned phrase (the copy-claims list plus a few of our own), a rank that is not a bare integer, or a
typed count outside a computed element. It never captures.

## Fonts

Pages link Newsreader, Hanken Grotesk and Spline Sans Mono (and Archivo Black for Poster) from
fonts.googleapis.com, with system fallbacks. Captures wait for `document.fonts.ready`; if the font host
is unreachable the capture falls back to the system fonts. Opening a page reveals only a font request
to Google.

## Scope

Nothing here is imported by the app or shipped. The basemap is not drawn (the Atlas shows a plain
graticule); the mockups show layout and integrity rules, not final visual polish.
