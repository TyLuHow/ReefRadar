# Phase 7 (Listening Bench): what exists, and what the owner needs to decide

Prepared 2026-12-17 to speed up `/gsd-discuss-phase 7`. Nothing here is decided. Facts come from a read-only inventory; the ones marked † were checked again in the code or data.

## Where each requirement stands

| Requirement | Today | Missing |
|---|---|---|
| LISTEN-01 real reef within 5 s of landing | Gallery of real clips, played on a press | Waits for the `/samples` API with no time limit†; no timing test |
| LISTEN-02 source, DOI and licence at every player | Bench, compare window (added 2026-12-17), gallery, `/dashboard/compare` | `/experience` demo and compare show no DOI or licence† |
| LISTEN-03 real spectrogram on every clip | Bench and compare window, with correct axes | Landing and `/experience` have none; `/dashboard/compare` draws its axis past 8 kHz on 16 kHz audio |
| LISTEN-04 band filters from one cited table | Real filters only on old `/experience` pages | None in the Bench†; the band tables disagree with each other; none has a citation |
| LISTEN-05 A/B/C at matched level | A and B play, matched by average level | C is drawn but never played†; the notice does not name the method or the size of the change |
| LISTEN-06 recovery ladder | Landing story with the four sites, one card each | No ladder to play in order, no level matching |
| LISTEN-07 place, date and time shown | On every compare row | No notice when the clips differ in country, date or hour |
| LISTEN-08 reference label against model reading | Two distinct styles exist | The Bench header shows the status word without saying whose label it is |
| LISTEN-09 no Web Audio, no autoplay | Message plus spectrogram; nothing starts by itself | No browser test that removes Web Audio |
| A11Y-02 keyboard | Play, step, scrub, compare swap | Band toggles control nothing yet; the Bench's own keys are untested |

## A finding about the ladder

The four clips now used were all recorded at 12:00, but the "restored under 3 months" clip (`ind_N1`) is from 7 September 2022 and the other three are from 30 August.

**They can come from the same minute†.** The archive listings show 4,033 one-minute clips recorded at the same time at all four sites, from 6 to 13 September 2022 and covering every hour. Noon is available on six days. That removes the date and time difference, and needs new excerpts for at least the other three sites.

It stays four different places, up to 1,060 m apart†, so the wording must not suggest one reef healing over time.

## Decisions for the owner

The first three shape the rest.

1. **What to call the bands.** The roadmap says fish, grazing and snapping shrimp. The project's own rules and tests ban species names on a band†, because energy in a band does not show which animal made it.
   - **Suggested:** two bands named by frequency, with a cited note on what is usually heard there. Drop "grazing" as a band of its own.
   - Or: keep the animal names with a "not species identification" caveat, and change the rules on purpose.
2. **Which source backs the bands.** Nothing in `citations.json` does, but a good source exists (read in the papers, 2026-12-17). Two studies of South Sulawesi reefs, with authors in common with MARRS, use the same two bands:

   | Band | What the authors say is in it |
   |---|---|
   | 50 to 800 Hz | Fish calls, which are mostly below 800 Hz |
   | 2 to 7 kHz | Invertebrates, mainly snapping shrimp |

   - Lamont et al. 2021, *Journal of Applied Ecology*, doi:10.1111/1365-2664.14089
   - Williams et al. 2022, *Ecological Indicators* 140, 108986, doi:10.1016/j.ecolind.2022.108986
   - **Suggested:** use these two bands and cite both papers. They fit under our 8 kHz limit. The gap from 0.8 to 2 kHz is theirs; playing all bands must still play everything.
   - Feeding sounds of parrotfish are reported at 2 to 6 kHz (Tricas and Boyle 2014, seen only in a search summary, not read). That lies inside the shrimp band, so a filter could not separate them.
3. **What "Listen" opens.** It goes to the old `/experience` page today.
   - **Suggested:** point it at the new Bench, and retire the old demo and compare pages once their features have moved.
4. **The third recording.**
   - **Suggested:** let people switch between A, B and C, with the level matched across all three.
   - Or: keep C as a picture only, or limit compare to two.
5. **How the ladder plays.**
   - **Suggested:** one rung at a time, in order, level matched, with the definition and place on each rung.
   - Or: four rows at once, which is hard to fit on a tablet.
6. **What "within 5 seconds" means.** Browsers block sound until a press.
   - **Suggested:** the first play button is ready quickly without waiting for the API, and sound starts right after the press. The test times both.
7. **Unfair comparisons.**
   - **Suggested:** one line above the rows naming what differs (country, date, hour).
8. **If Web Audio is missing.**
   - **Suggested:** a plain audio player with no bands or level matching. The spectrogram already works.

Technical choices such as filter steepness are left to planning.
