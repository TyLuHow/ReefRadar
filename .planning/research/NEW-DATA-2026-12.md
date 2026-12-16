# New data ReefRadar could use

**Checked:** 2026-12-16. **Scope:** research only. Nothing here has been ingested, and no citation has been added to the app.

"Confirmed" means the dataset record or API was opened twice, once by a research pass and once in a separate check. "Single check" means one pass read it. Anything else is marked as not confirmed.

## The short version

1. **Use three open audio sources first:** Moorea (10 reefs), Cousin Island in Seychelles (3 reefs) and NOAA SanctSound (the four Florida Keys sites the app shows without sound).
2. **The label problem gets better, not solved.** Only Seychelles comes with healthy and degraded labels like the classifier's, and it is one location. Its restored reef matches no model class. Moorea can be labelled from published coral cover, but only with a written rule.
3. **MARRS has no newer data.** Its paper has been accepted by the Journal of Applied Ecology, according to the authors' code deposit of 2026-12-06 (10.5281/zenodo.24897795).
4. **Large archives can be sampled.** The contents of a 40 GB Moorea zip (10,782 one-minute clips) were listed by reading 1.8 MB, and single clips can be read the same way. One clip is about 3.7 MB compressed.

## Use first

### 1. Moorea, French Polynesia: ten reefs, January to February 2021. Confirmed

- **What:** 20 Zenodo records by Raick et al., published 2024-10 to 2026-02, about 790 GB in total. Continuous recording in one-minute WAV files, 44.1 kHz, 16-bit, mono, 10 m depth, with coordinates in every record.
- **Reefs:** in marine protected areas: Tetaiuo, Tiahura, Pihaena, Nuarei. Outside: Gendron, Papetoai, Entre deux baies (E2B), Temae, Aroa, Vaiare.
- **Records:** 13954462, 13958536, 13959351, 13963791, 13968891, 18431776, 18478508, 18478655, 18478660, 18478672, 18482199, 18482208, 18482224, 18482232, 18538018, 18538488, 18540017, 18541031, 18546639, 18549519.
- **Paper:** 10.1098/rsos.241938 (2025). It covers eight of the ten reefs (not Aroa or Vaiare) and compares 2015, before two bleaching events, with 2021. It reports coral-cover change per reef and links it to high-frequency night-time sound.
- **Licence:** CC BY-NC-SA 4.0. Non-commercial and share-alike, so anything adapted from it must be kept separable and carry the same licence.
- **Catch:** protected does not mean healthy. The 2015 recordings are not in the 20 records.
- **Adds:** ten mapped, playable reefs on an island the app does not cover, and continuous day and night recording.

### 2. Cousin Island, Seychelles: healthy, degraded and restored. Confirmed

- **What:** 10.5281/zenodo.18631770 (2026-02-13), 3.1 GB. 576 one-minute clips, 48 kHz, 16-bit, HydroMoth, 13 November to 11 December 2023. Four times of day across four moon phases, balanced across the three reefs.
- **Labels:** assigned by the authors, from data before the 1998 and 2016 bleaching events and monitoring since. Coral cover in 2023: healthy 33%, outplant 12%, degraded 3%.
- **The restored reef does not match the model's `restored_early` class.** That class means under 3 months since installation. This reef has been replanted continuously since 2012.
- **Paper:** 10.1371/journal.pone.0347307 (2026-05-27). Manual fish-sound counts grouped the restored reef with the healthy one. Machine-learning features grouped it with the degraded one. That disagreement is worth showing.
- **Licence:** CC BY 4.0.
- **Catch:** the paper puts the reefs about 50 m apart and calls itself a single-site study. Count it as **one** independent location. Two authors also work on MARRS.
- **Adds:** a held-out test of healthy against degraded from another ocean region.

### 3. NOAA SanctSound, Florida Keys: sound for four silent sites. Confirmed

- **What:** 8,689 FLAC files, about 4.6 TB, mono, 48 kHz (single check for the format), December 2018 to June 2022, with gaps. `https://storage.googleapis.com/noaa-passive-bioacoustic/sanctsound/audio/fk01/` to `fk04/`. No sign-in.
- **Citation:** 10.25921/saca-sp25.
- **Labels:** none. NOAA assigns no habitat state. CREMP coral-cover stations lie within 0.4 km of FK02 and FK04 and about 5 km from FK01 and FK03 (single check).
- **Licence:** the app records US Government public domain. One catalogue says CC0 but also "non-public"; the NCEI page states no licence. Resolve the wording before publishing clips.
- **Catch:** NOAA flags the first FK01 deployment as compromised. Files are 150 to 400 MB each, and partial reads of FLAC were not tested.
- **Adds:** sound and multi-year time for sites already on the map. Their positions are corrected in contract v3.

### 4. Sulawesi and Lizard Island, 2018. Confirmed, with a licence question

- **Sulawesi:** 10.5281/zenodo.14841479, 17.9 GB, 5,869 one-minute clips, 48 kHz, 27 August to 7 September 2018, 23 site codes. The paper (10.1371/journal.pcbi.1013029) classes sites by high or low coral cover around Bontosua and Badi islands. The licence field says only "other-open".
- **Lizard Island:** 10.5281/zenodo.10533066, 25 GB, 48 kHz, October 2018, 12 sites, CC BY 4.0. Labels are high or low **fish diversity**, not coral condition.
- **Catch:** the same research group as MARRS. The Sulawesi sites are probably close to MARRS sites, recorded years earlier. That makes them a possible time comparison and not new independent locations.

## Useful as context

| Source | Use | Licence | Limits |
|---|---|---|---|
| NOAA Coral Reef Watch heat stress, 5 km, daily | Heat history for each place | Open, cite NOAA; use 2002 onward | Heat stress is not observed bleaching, and all the sites in a place share one or two pixels |
| NOAA NCRMP surveys, Florida Keys | Measured coral condition near the Keys sites | CC BY 4.0 | Survey points are not at the recorders |
| AIMS Long-Term Monitoring Program | Reef history for the Great Barrier Reef sites | CC BY-NC 4.0 | Whole-reef scale |
| Moorea Coral Reef LTER | Yearly coral cover since 2005, beside source 1 | Not stated in the DOI record | Check the licence first |

The heat-stress service was queried again in the separate check. Yearly peaks in degree heating weeks: Florida Keys 17.5 to 18.5 (2023) and 16.8 to 16.9 (2026); South Sulawesi 8.0 (2024), and 6.8 on 2026-12-12; Seychelles 10.0 (2016); Moorea never reached 4 since 2002. The other three rows are single checks.

## Sounds and models

- **Perch 2.0 handle:** `google/bird-vocalization-classifier/tensorFlow2/perch_v2` and `perch_v2_cpu`, read from the perch-hoplite source (single check). This answers the open note in `STATE.md`. Output is 1,536 values, against 1,280 for SurfPerch, so a switch means re-embedding everything and retraining.
- **Perch 2.0 or SurfPerch:** published scores on reef sound events are a near tie (0.981 and 0.986, arXiv 2512.03219), and SurfPerch trained on that benchmark. Nothing published compares them on reef condition at unseen sites. Phase 12's own test has to decide.
- **Reef fish sounds, Curaçao:** 10.5061/dryad.mcvdnckcp, CC0, 46 species (single check; one pass could not confirm the location). Useful for naming sounds, not for condition.
- **ReefSet:** the latest Zenodo version is 11071202, not the 11060189 cited in this project. Do not use it to score SurfPerch, which was trained on it.

## Worth asking for

- **US Virgin Islands** (10.3389/frsen.2024.1338586): three reefs with measured coral cover of 26%, 14% and 5%. The best design found, available on request only.
- **Moorea 2015:** the recordings from before the bleaching, to pair with source 1.

## Lower priority

- **Réunion 2018**, 10.5281/zenodo.3365195, CC BY 4.0: 215 one-minute clips at 100 kHz, nine sites. Open and confirmed, but only 3.6 hours, and condition labels were not found.
- **Koh Man, Thailand**, Hugging Face `WasuratS/ocean_soundscape`, CC BY-NC 4.0: "good" and "degraded" in file names, 2026. Access needs approval, and no paper was found.

## Do not use

- Any layer that would turn protection status or heat stress into a health label.
- Hawaii spectrogram set on Kaggle: the raw audio is restricted.
- NOAA deep-water recorders: not reef recordings.
- A few repositories with reef names but no audio, which looked fabricated.

## Not found

No open reef audio was found for the Philippines, Belize or the Red Sea, or for the Maldives beyond MARRS. No open recordings cover the same reef before and after bleaching. Several publishers blocked automated reading, so data statements for recent papers on Singapore, Okinawa and bomb fishing are unchecked.

## Suggested order

1. **Pilot on Seychelles. Done 2026-12-16** (quick task 261216-0x5): no evidence that the current model transfers (balanced accuracy 0.495, and 0.443 once the clips were limited to the 8 kHz range that MARRS audio has). Keep this set for testing. **Reduce every non-MARRS recording to 16 kHz first**, or the sound range itself changes the result.
2. **Sample Moorea.** For example, 200 clips from each of ten reefs, spread across day and night: about 7.5 GB of transfer. Write the coral-cover rule **before** looking at model results.
3. **Sample SanctSound** for playable clips and time of day at the four Keys sites.
4. **Ask** for the Virgin Islands and 2015 Moorea recordings.

This fits Phase 8 (ingestion), Phase 11 (embedding), Phase 12 (retraining) and Phase 14 (time). Phase 8 currently names only MARRS and Hurricane Irma, so its requirements would need to grow. Embedding cost was not measured; Phase 11 already requires a pilot under the $25 monthly ceiling.
