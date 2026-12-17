---
phase: 6
slug: instrument-shell-atlas
audited: 2026-12-17
score: 15/24
auditor: gsd-ui-auditor (14 of 40 screenshots opened), findings checked by Claude
---

# Phase 6 — UI Review

Audited against `06-UI-SPEC.md`. The owner's `keep-atlas` decision was not reopened. The score is the auditor's, from before the fixes below.

| Pillar | Score (of 4) | Main reason |
|---|---|---|
| Copywriting | 3 | Matches the spec; the label's author is named twice in a row |
| Visuals | 2 | Permanent outline on the nearest sites, tray marks over text |
| Color | 2 | Accent used by that outline |
| Typography | 3 | Declared roles only |
| Spacing | 2 | Two-row header, tall table rows |
| Experience design | 3 | All states covered |

## Fixed

| Finding | Evidence | Fix |
|---|---|---|
| Every row of the nearest-sites list showed the keyboard focus ring all the time, so all five looked selected | `NearestSites.tsx` used the ring without a focus condition; visible in every site-view screenshot | Ring only on keyboard focus |
| A tray mark scrolled out of the tray was drawn over the method line | `explore-sound-atlas-1440`, on the word "computed" | The mark is cut at the tray's edge |
| The offset note covered two fitted marks at 1024 px (found by a new test, not by this audit) | `ind_D2`, `ind_H6` | Fits leave 24 px more at the bottom |

Tests are in `tests/e2e/explore-fixes.spec.ts`. The site-view and sound screenshots change and need regenerating.

## For the owner to decide

None of these was changed, because each alters a layout the owner approved.

1. **Table rows are about 113 px tall, and the spec says 44** (line 295). The place name wraps to four lines in a narrow column. Options: keep it, shorten the place to its region, or drop a column.
2. **By sound puts the tray beside a plot about 460 px wide.** The spec says beside only when the plot is at least 720 px (line 249); the code compares the whole area with 720. Moving the tray below gives a wider, shorter plot.
3. **The Atlas header takes two rows in By place at 1440 px and one in By sound,** so the map moves by about 40 px when the layout changes. The code comment records this as a known compromise.
4. **At 390 px the header is three rows;** the spec says two (line 177).
5. **The Poster sound view is very small inside its review frame.** Poster is not shipped.

## Not accepted

- "Contract v1" in the header is correct: the test data is contract v1, and the number is read from it.
- The large count in the empty Overview is the spec's own `numeral` style (line 355).
