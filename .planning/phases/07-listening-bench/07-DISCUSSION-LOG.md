# Phase 7: Listening Bench - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-18
**Phase:** 07-listening-bench
**Areas discussed:** Frequency bands, Comparison, Recovery ladder, Front door

---

## Frequency bands

| Option | Description | Selected |
|--------|-------------|----------|
| Two cited bands (recommended) | 50 to 800 Hz and 2 to 7 kHz from Lamont et al. 2021 and Williams et al. 2022 | ✓ |
| Old three-band split | Existing split with no citation | |
| Find a third cited band | Search for a cited grazing band | |
| Table in the app, citations in citations.json (recommended) | Can move to a contract later | ✓ |
| Table in the next contract version | Needs a publish, AWS credentials and the owner's go-ahead | |
| Frequency names + note | Name by range with a cited note; keeps the no-species rule | ✓ |
| Animal names + caveat | Fish and shrimp with a caveat; changes the rule and its tests | |

**User's choice:** Accept all; frequency names with a cited note.

---

## Comparison

| Option | Description | Selected |
|--------|-------------|----------|
| Crossfade two of three | Crossfader between any two chosen clips | |
| Switch A / B / C | One clip at a time, shared playhead | |
| You decide | | ✓ |
| Highlight in each row | Mark the differing field per row | |
| One line above rows | One sentence naming what differs | |
| You decide | | ✓ |

**User's choice:** You decide, for both.

---

## Recovery ladder

| Option | Description | Selected |
|--------|-------------|----------|
| Four new same-minute excerpts (recommended) | From the MARRS archive, 6 to 13 Sept 2022, around noon; ask before downloading | ✓ |
| Today's clips with a disclosed date difference | ind_N1 from 7 Sept, others from 30 Aug | |
| Noon clips already on this Mac | Different days and minutes | |
| Four rows at once | All four spectrograms stacked | |
| One rung at a time | Step through in order | |
| You decide | | ✓ |

**User's choice:** Accept the same-minute excerpts; ladder layout left to Claude.

---

## Front door

| Option | Description | Selected |
|--------|-------------|----------|
| New /listen route (recommended) | Featured clip, A/B/C compare and ladder; Listen points there; landing gets a play-ready clip | ✓ |
| /explore with the Bench expanded | No new route | |
| Upgrade /experience in place | Old code and baselines | |

**User's choice:** Accept all.

---

## Decided autonomously

[auto] [Front door] — Q: "What does within 5 seconds mean?" → Selected: "First play button ready without the API; sound right after the press; a test times both" (reversible technical — decided autonomously: loading order and a test only)
[auto] [Front door] — Q: "Behaviour without Web Audio?" → Selected: "Plain audio element, no bands or level matching, one-line note; spectrogram still shows" (reversible technical — decided autonomously: one fallback branch)
[auto] [Comparison] — Q: "How are levels matched?" → Selected: "Average (RMS) level over the whole excerpt, change shown per clip in dB" (reversible technical — decided autonomously: one function and one line of copy)
[auto] [Bands] — Q: "What plays when every band is on?" → Selected: "The unfiltered recording" (reversible technical — decided autonomously: one branch in the audio engine)
[auto] [Bands] — Q: "How are bands filtered?" → Selected: "Web Audio band-pass; order and steepness at planning" (reversible technical — decided autonomously: internal parameters)
[auto] [Comparison] — Q: "Reference labels vs model readings?" → Selected: "Reuse Phase 4 RLabel and ProvenanceChip styles" (reversible technical — decided autonomously: existing components)

## Claude's Discretion

- A/B/C playback model.
- How confounds (country, date, hour) are shown.
- Ladder playback layout.

## Deferred Ideas

- Pan and zoom in the By sound view (owner undecided, Phase 6 UAT test 5).
