# Phase 7: reported sound sources by region

Prepared 2026-12-18 for the owner's request that each site show the sound sources published studies report for its region (Phase 7 CONTEXT.md, "Region sound sources"). Three literature reviews, one per ocean, run in parallel. Each reviewer cited only what it opened, tags every source by how much was read (full text, abstract only, snippet only), and every claim by evidence type: (a) identified in the study's own recordings, (b) inferred by the authors, (c) general or cited background. Snippet-only sources are listed but not used.

## What the app may say, and how

- Wording is always attribution from the literature, never identification: "In published studies of reefs in this region, sound in this band has been attributed to …", followed by "The recording itself cannot show which animal made a sound."
- Almost every attribution found is type (b) or (c). Few sources are confirmed by video or tank recordings in the same place (the Dry Tortugas grouper, squirrelfish and damselfish calls in Locascio & Burton 2016 are an exception, and they are not from the Keys reefs themselves).
- The app's two bands, 50 to 800 Hz and 2 to 7 kHz, are the bands Lamont et al. (J Appl Ecol, doi:10.1111/1365-2664.14089) defined for the MARRS restoration reefs in South Sulawesi; Williams et al. 2022 (Ecol Indic 140, 108986) uses them too.
- The most complete per-country source for the MARRS recordings is a preprint (Williams et al. 2025, bioRxiv doi:10.1101/2025.09.24.678197; data doi:10.5522/04/29958062.v2), not peer reviewed. Use it only with that label.

## Findings that matter beyond the band notes

1. **Two place names in the contract are wrong.** The MARRS dataset map, and the app's own coordinates, put the five Kenya sites at about 2.21°S, 41.01°E (Lamu archipelago, about 250 km from Mombasa; the preprint's acknowledgements name Lamu County) and the five Maldives sites at about 4.886°N, 72.93°E (near Fulhadhoo, Goidhoo Atoll), not "Mombasa Coast" and "North Male Atoll". The positions are right; the labels come from `contracts/fixtures/legacy-site-coordinates.json`. Separate correction task.
2. **The Great Barrier Reef MARRS recordings are from Moore Reef, off Cairns** (inferred from the preprint's acknowledgements), not Lizard Island.
3. **The three Bora-Bora sites are the same places as three sites in Minier et al. 2023** (Marine Biology, doi:10.1007/s00227-023-04206-3): tourist = fringing reef FR1, undisturbed = barrier reef BR2, boat traffic = channel reef C1.
4. **Mexico's MARRS sites are in Parque Nacional Arrecifes de Xcalak** (preprint).
5. **Conflicts to handle in wording:** shrimp snaps are put at 7 to 20 kHz in Simmons et al. 2021 (Florida Keys) but at about 2 to 5 kHz in Keys and Caribbean data; snappers have no evidence of making sound (Locascio & Burton 2016); fish day/night patterns disagree between studies, so no single rule should be stated; boat noise falls in both bands and the gap; humpback song (100 to 4000 Hz) spans both bands in season on the GBR (June to September) and in French Polynesia (July to December), but no Bora-Bora paper reports it.

The three reviews follow unchanged.


---

## What the literature says makes the sound: South Sulawesi, Maldives, Kenya

Research notes for ReefRadar. These notes report what published studies attribute sound to in each region. They do not identify any species in ReefRadar's own recordings.

Compiled 2026-12-18.

## How to read this

**App bands**
- **Low:** 50–800 Hz
- **High:** 2–7 kHz
- **Gap:** 0.8–2 kHz, which is not covered by either band
- Recordings stop at 8 kHz.

Where this file says "spans", the source has energy in more than one of these ranges.

**Evidence types**
- **(a)** The study tied the sound to its source with direct evidence, such as video, a diver watching, or tank recordings.
- **(b)** The study inferred or assumed the source. Examples are spectral similarity to sounds described elsewhere, or a band named after its "usual" source.
- **(c)** A general or textbook claim the study cites from other places, not something shown at the study site.

**Only sources I opened are cited.** For each, the notes say whether I read the full text or only the abstract. Items I saw only in a search snippet are marked "snippet only, not read" and are not used as primary sources.

**Where the app's bands come from.** The app's two bands are exactly the bands used in Lamont et al. (2021/2022) for the MARRS recordings:
- Low: "low-frequency (50–800 Hz)"
- High: "high-frequency (2,000–7,000 Hz)"

Williams et al. (2022) uses the same bands, as "0.05–0.8 kHz" and "2–7 kHz". You can therefore cite Lamont et al. for the band choice itself.

### Two things to check before writing site text

**1. The main multi-region study is still a preprint.** It is Williams et al. (2025, bioRxiv), which covers Indonesia, Kenya and the Maldives. As of the v3 posting (6 Oct 2025), it had not been peer reviewed, and I found no journal version. Its findings are the closest match to all three regions, but label them "preprint".

**2. The project locations in that study may not match the app's site labels.** The preprint's public dataset includes a site map: Williams & Jones, UCL Research Data Repository, doi:10.5522/04/29958062.v2, file `study_sites_map.kml`, which I downloaded and read.
- **Kenya:** The sites are at about 2.21° S, 41.01° E. That is in the Lamu archipelago, and the preprint's acknowledgements thank "Lamu County" and The Ocean Trust. It is not the Mombasa coast, about 250 km to the south-west.
- **Maldives:** The sites are at about 4.886° N, 72.92–72.94° E. In my reading of those coordinates, that is near Fulhadhoo (Goidhoo Atoll). It is not North Malé Atoll, which lies roughly 4.2–4.7° N, 73.3–73.6° E.
- **Indonesia:** The sites are at about 4.92–4.94° S, 119.316–119.320° E, which is Bontosua and the nearby reefs. That matches.
- **Recording limit:** The dataset is sampled at 16 kHz, so it records up to 8 kHz, which is the same limit as the app's recordings.

If ReefRadar's Kenya and Maldives audio comes from this dataset, the app's place labels for those two regions may be wrong. If the audio comes from elsewhere, the preprint is a "nearest equivalent", not a same-site source.

---

## 1. South Sulawesi, Indonesia (Spermonde Archipelago: Badi, Bontosua and Salisi reefs, MARRS sites)

**Primary same-place studies**
- **Lamont et al. 2021/2022 (L21)**
  - Place: Badi and Bontosua Islands, Spermonde Archipelago, 4°56.9′S 119°18.1′E.
  - Recordings: SoundTrap at 48 kHz, Aug–Sep 2018 and Jun–Jul 2019.
  - Habitats: healthy, degraded and restored.
  - Read in full.
- **Williams et al. 2022 (W22)**
  - Place: the same sites (healthy, degraded, mature restored and newly restored); Aug–Sep 2018.
  - Read in full.
- **Williams et al. 2025, PLOS Comp Biol (W25c)**
  - Place: Bontosua and Badi; 3,335 one-minute files.
  - I read the main text on PMC, but not the supplement.
- **Williams et al. 2025 preprint (W25p)**
  - Place: "Indonesia" project, 21 sites near Bontosua.
  - Recordings: HydroMoth at 16 kHz, between Oct 2021 and Jun 2023.
  - Read in full, including the supplementary tables. Not peer reviewed.
- **Chapuis et al. 2025 (C25)**
  - Recordings: "Sulawesi, Indonesia", SoundTrap 300 STD at 48 kHz, Aug–Sep 2018, 2–5 m depth. This matches the MARRS dataset.
  - Read via the publisher's HTML.

| Source | Sound type | Frequency range as reported | App band | Evidence type | Citation |
|---|---|---|---|---|---|
| Snapping shrimp (Alpheidae; no genus or species given for this region) | Broadband snaps. A dense "crackle" in the background. | L21: snaps "cover a broadband spectrum (i.e. they occupy both low- and high-frequency bandwidths)". L21: the 2–7 kHz band is "likely to have been dominated by invertebrate sounds". W22: the 2–7 kHz band "comprised invertebrate (primarily snapping shrimp) sound"; also "2–7 kHz frequency band where snapping shrimp sound dominates". W25c: "2–8 kHz where snapping shrimp sound dominates". W25p "Snap" sonotype: 0–8000 Hz, about 0.1 s. W25p counted only nearby snaps that make an unbroken signal across 0–8 kHz: 515,843 detections in Indonesia. | Spans both bands. **Main contributor in High.** | (b). Assigned by band and sound character; no shrimp were observed. W22 cites Elise et al. 2019a and Au & Banks 1998 (Hawaii) for the 2–7 kHz claim (c). | L21; W22; W25c; W25p |
| Snapping shrimp: habitat pattern | Snap counts | As above | High | (b). Preprint. | W25p: snapping shrimp activity was 496% higher on healthy than degraded reefs in Indonesia, 214% higher on mid-stage restored reefs (not quite significant, p = 0.063), and 82% lower on early-stage restored reefs. Time-of-day pattern for snaps in this region: not given. |
| Fish, unidentified ("biophonic sound types") | 10 named types in L21 Table 1. Pulse trains: purr, raspberry, croak, growl. Tonal: grunt, foghorn, whoop, laugh. Percussive: knock. | Dominant frequencies: knock 800 Hz, purr 400, raspberry 320, croak 700, growl 300, grunt 150, foghorn 200, whoop 650, laugh 150 Hz. L21: "all of the biotic sounds driving phonic richness have peak frequencies between 150 and 800 Hz". W22: the 0.05–0.8 kHz band "covered all the known fish vocalisations within the dataset". | **Low.** Knock is at the 800 Hz edge. | (b). L21 judged them biophonic from "very similar spectral characteristics to fish sounds documented on coral reefs by previous studies". L21: "we cannot confidently ascribe any of these sounds to an individual species". | L21 |
| Fish: time of day (from L21 Table 1, most frequent period) | As above | n/a | Low | (b) | Sunrise: growl, whoop, laugh. Afternoon: foghorn. Sunset: knock, grunt. Sunset and night: croak. Night: purr, raspberry. Overall, 2 types peaked in the daytime, 5 at dusk and dawn, and 3 at night (L21). |
| Fish: candidate families named only from other places' literature | Percussive and pulse-train sounds: triggerfish (Balistidae), damselfish (Pomacentridae), butterflyfish (Chaetodontidae). Growl and grunt: soldierfish (Holocentridae). Whoop: Ambon damselfish *Pomacentrus amboinensis*. | Range not given for these links | Low | **(c).** L21 cites Parmentier & Frederich 2016 and Tricas & Boyle 2014. These are associations from other places, not identifications at Spermonde. | L21 (Discussion) |
| Fish sonotypes, 2021–23 HydroMoth dataset | Pulse knock, pulse purr, oink, rattle, moan, croak, laugh, wipe | Pulse knock 150–750 Hz. Pulse purr 300–600. Oink 50–1000. Rattle 50–1000; a chorus that "dominates the soundscape" and was found only in Indonesia. Moan 100–1000. Croak 50–850. Laugh 100–800. Wipe 100–600. These are minimum to maximum bounds. | Mostly **Low**. Several reach up to 1000 Hz, into the gap. | (b). Grouped by sound type, called "putative fish sonotype detections", and not assigned to any group of animals. Preprint. | W25p, Supp. Table 2. Night fish sounds were 639% higher on healthy reefs and 564% higher on mid-stage restored reefs than on degraded reefs. |
| Fish calls, automated detection (same 2018 MARRS data) | Short pulsed calls | 23,015 calls analysed. Dominant frequency: mean 379 Hz, median 208 Hz. Duration: mean 0.094 s. The detector covered 100–3000 Hz. | **Low** | (b). Unidentified "putative fish calls". | C25 |
| Grazing: parrotfish or other "excavating grazers" biting rock | "Scrape": a crunching sound | L21: "Broadband". Most often in the morning and afternoon; present in 37 of 91 samples. W25p "Scrape": 0–8000 Hz, about 0.1 s, "indicative of parrotfish grazing"; 20,771 detections in Indonesia. | **Spans both bands.** The energy is in High (see the Hawaii row). | (b) at this site: inferred from the sound. The link between the sound and parrotfish biting was shown by video in Hawaii: see the general rows below (a). | L21; W25p |
| Boats and other human noise | Small-boat engines, distant shipping, **blast-fishing explosions**, boats docking and anchoring | Range not given | Range not given (boat noise is usually low-frequency; not stated in these papers) | (a)-like: heard and seen in the spectrograms of the Spermonde recordings, then excluded. L21 swapped in other samples; W22 removed recordings with "motorboat noise". | L21 (Methods); W22 |
| Wind, rain, currents, sediment and rubble movement | Background, non-biological | L21: "no discernible differences in environmental sounds (wind, rain, currents or sediment movement) between sites"; all recordings in calm weather. W22 excluded frequencies below 50 Hz "to remove geophonic noise and self-noise". W22 suggests that moving coral rubble or wave noise might sound different on rubble fields. | Mostly below 50 Hz (cut off); no other range given | (b). W22 calls this possible, not shown. | L21; W22 |
| Other invertebrates: urchin feeding, hard-shelled animals, photosynthesising algae | Not described at this site | Range not given in W22 | Unknown | **(c).** W22 lists these as "well documented contributors to reef soundscapes", citing studies from other places. | W22 (Discussion) |
| Whales or dolphins | Not reported in any Spermonde study I read | n/a | n/a | n/a | Gap |

**Confidence and gaps (South Sulawesi)**
- **Confidence is high for:**
  - The band-level statement: Low is mostly fish and High is mostly snapping shrimp. Three peer-reviewed papers from the same sites state it (L21, W22, W25c).
  - The detailed list of fish sound types and their timing (L21).
- **The animals are not identified.** No paper identified the shrimp or fish to species at Spermonde. The shrimp claim is an inference from sound character and band; the fish families are associations from the literature (c).
- **Suggested app wording:** "In published studies of the MARRS reefs at Badi and Bontosua, sound between 2 and 7 kHz is attributed mainly to snapping shrimp (Alpheidae) [Lamont et al. 2022; Williams et al. 2022], and sound below 800 Hz mainly to unidentified fish calls, including knocks, purrs, croaks, growls, grunts and whoops [Lamont et al. 2022]."
- **Grazing scrapes** are present and broadband. Do not attribute them firmly to parrotfish at this site. Write "consistent with parrotfish grazing" instead.
- **The 0.8–2 kHz gap** holds the upper edge of several fish sonotypes (W25p) and part of the snap energy. No source is described as centred in the gap here.
- **No "Williams et al. 2024" paper on fish sound types at restored reefs was found.** The closest items are:
  - W25c (PLOS Comp Biol 2025), an AI benchmarking paper that does not describe sound types.
  - W25p (bioRxiv 2025, not peer reviewed), which does describe sound types.
  - Lamont et al. 2022 *Remote Sensing in Ecology and Conservation* (HydroMoth): I saw only the abstract summary and the site was not confirmed, so it is not used.
- **Not found for Spermonde:** time-of-day data for snapping shrimp, and any whale records.

---

## 2. North Malé Atoll, Maldives

**There is no same-place study.** I found no peer-reviewed soundscape study from North Malé Atoll. Nearest equivalents:
- **W25p (preprint):** "Maldives" project run by the Maldives Coral Institute.
  - Recordings: HydroMoth at 16 kHz, 2021–23.
  - Sites: 2 healthy, 2 degraded (degraded by "construction sedimentation") and 1 early-stage restored.
  - The dataset coordinates (about 4.886° N, 72.92–72.94° E) put them near Fulhadhoo, Goidhoo Atoll, not North Malé.
- **C25:** "Fulhadhoo, Maldives".
  - Recordings: HydroMoth at 32 kHz, downsampled to 16 kHz; Oct–Nov 2021; 2–5 m depth.
  - Peer reviewed. I read the publisher's HTML.
- **Panicker & Stafford 2023 (PS23):** Kavaratti Atoll, Lakshadweep, India. Kavaratti is at the northern end of the same Laccadive–Maldives–Chagos Ridge, about 700 km north of Malé.
  - Recordings: outer-reef slope at 11 m and 18 m depth, Jan–Oct 2019, recorded up to 48 kHz.
  - Peer reviewed; I read the abstract.
  - I read the full text of the same chapter in Panicker's 2022 PhD thesis (University of Washington). The frequency bands below come from the thesis and may differ slightly from the published version.

| Source | Sound type | Frequency range as reported | App band | Evidence type | Citation and place |
|---|---|---|---|---|---|
| Snapping shrimp (Alpheidae) | Broadband snaps | W25p "Snap": 0–8000 Hz; 84,368 detections; **false-positive rate 14%**, the highest of any project. | Spans both. **Main contributor in High.** | (b). Preprint. | W25p, Fulhadhoo area. Snapping shrimp activity on degraded reefs was higher than on other habitat types, but not significantly. |
| Snapping shrimp night chorus | A chorus of snaps | Analysis band 2000–30,000 Hz; peak "from dusk to dawn". Louder at new moon and in lower wind. | **High** | (b). The band was named after the shrimp chorus by spectrogram inspection and the literature (Everest et al. 1948). | PS23 and the thesis, Kavaratti, Lakshadweep |
| Fish, unidentified sonotypes | Pulse knock, pop, croak, pulse rumble, raspberry, grunt | Pulse knock 150–750 Hz. Pop 100–900. Croak 50–850. Pulse rumble 50–900 (found only in the Maldives). Raspberry 100–700 (found only in the Maldives). Grunt 200–1000 (found only in the Maldives). | Mostly **Low**, with upper edges in the gap | (b). Putative fish; not assigned to any group of animals. Preprint. | W25p, Supp. Table 2. Night fish sounds were 993% higher on healthy than degraded reefs, and the number of fish sound types was 72% higher. |
| Fish calls, automated detection | Short pulsed calls | 13,756 calls. Dominant frequency: mean 813 Hz, median 554 Hz. Duration: mean 0.094 s. Detector covered 100–3000 Hz. | Median in **Low**. The mean falls in the gap, so many calls lie in 0.8–2 kHz. | (b). "Putative" calls, not identified. The paper mentions Pomacentridae and Chaetodontidae only as families described elsewhere (c). | C25, Fulhadhoo |
| Dusk fish chorus | A chorus after sunset, 19:00–20:00 local time; maximum amplitude about 150–200 Hz | Analysis band 200–600 Hz. Loudest at full and waning moon. Low-frequency choruses louder in January–March, between the monsoons. | **Low** | (b). The source is inferred from similar Great Barrier Reef choruses; the families listed (Pomacentridae, Holocentridae, Apogonidae, Pempheridae and others) are (c). | PS23 and the thesis, Kavaratti |
| "Midnight chorus" | A chorus at 22:00–23:00 local time | Analysis band 1000–1200 Hz | **Gap (0.8–2 kHz)** | (b), speculative. PS23 says it is "speculated to be produced by myctophids" (lanternfish). The thesis also considered sea urchins or other night-active fish. | PS23 and the thesis, Kavaratti |
| Grazing scrape (parrotfish) | Crunching bites | W25p "Scrape": 0–8000 Hz; 3,320 detections | Spans both; energy mostly High | (b) at this site. See the Hawaii row in the general table (a). | W25p |
| Waves and wind | Low rumble | 20–100 Hz band. About 12 dB louder in the south-west monsoon (June–October). Rises with wind speed when wind is above about 5 m/s. | Mostly below Low. The 50–100 Hz part overlaps the bottom of Low. | (b). Correlation with wind data; the source is identified from the textbook literature (Wenz 1962). | PS23 and the thesis, Kavaratti |
| Boats | Small fishing vessels, passenger ferries and ships | Range not given. Described as "not conspicuous" in long-term averages, so left out of the analysis. | Range not given | Observed in the recordings (thesis) | Thesis, Kavaratti. No peer-reviewed boat-noise study from the Maldives found. A University of Bristol MSc thesis on motorboat noise in the Maldives exists: snippet only, not read, not peer reviewed. |
| Whales | Not covered by any Maldives reef soundscape paper I read | n/a | n/a | n/a | Gap. The Panicker thesis mentions pygmy blue whale songs off Lakshadweep (Panicker & Stafford 2021); I did not read that paper. |

**Confidence and gaps (Maldives)**
- **Confidence is low to moderate for North Malé specifically.** No study covers that atoll.
  - The closest data come from Fulhadhoo, Goidhoo Atoll: C25 is peer reviewed and W25p is a preprint.
  - The best-described seasonal and diel patterns come from Lakshadweep (PS23), not the Maldives.
- **What is consistent everywhere:** snapping shrimp dominate the High band (b everywhere) and unidentified fish dominate Low.
- **Maldives fish calls sit higher than Spermonde calls** in C25: the Maldives median was 554 Hz against 208 Hz for Sulawesi. More Maldives fish energy may therefore fall in the 0.8–2 kHz gap.
- **W25p's Maldives snap classifier had a 14% false-positive rate**, so its snap counts are less reliable than the other projects'.
- **No source is identified to species.**
- **Suggested app wording:** "No published soundscape study covers North Malé Atoll. In the nearest studies (Fulhadhoo, Maldives; Kavaratti, Lakshadweep), sound between 2 and 7 kHz is attributed to snapping shrimp, and sound below 800 Hz to unidentified fish calls and a dusk fish chorus [Chapuis et al. 2025; Panicker & Stafford 2023]."

---

## 3. Mombasa coast, Kenya (Kenyan coast and western Indian Ocean fringing reefs)

**There is no same-place study.** I found no peer-reviewed soundscape study from the Mombasa coast. Nearest equivalents:
- **W25p (preprint):** "Kenya" project run by The Ocean Trust in Lamu County.
  - Dataset coordinates: about 2.21° S, 41.01° E, which is about 250 km north-east of Mombasa on the same Kenyan coast.
  - Recordings: HydroMoth at 16 kHz.
  - Sites: 2 healthy (54% hard coral cover), 2 degraded (by overfishing; 0–1% cover) and 1 early-stage restored.
  - This is the closest Kenyan source, but it is not peer reviewed.
- **Lillis & Caputo 2026 (LC26):** Zanzibar, Tanzania (Chumbe Island Coral Park and Jambiani lagoon) and Vilankulo/Bazaruto, Mozambique.
  - Book chapter in *The Effects of Noise on Aquatic Life IV* (Springer). Abstract only.
- **Croasdale et al. 2026 (Cr26):** Cousin Island Special Reserve, Seychelles, Nov 2023.
  - Peer reviewed; read in full.
- **PS23 (Lakshadweep):** relevant only as a wider western Indian Ocean comparison.

| Source | Sound type | Frequency range as reported | App band | Evidence type | Citation and place |
|---|---|---|---|---|---|
| Snapping shrimp (Alpheidae) | Broadband snaps | W25p "Snap": 0–8000 Hz; **95,824 detections**, AUC 0.998, 0% false positives. In Kenya, snaps far outnumber any fish sonotype. | Spans both. **Dominant in High.** | (b). Preprint. | W25p, Lamu. Snaps were 99% lower on the early-stage restored site than on degraded sites, and degraded sites had higher (not significant) snap counts. |
| Snapping shrimp (*Alpheus*, *Synalpheus*) | Snaps | Snap rates of "1000–4000 snaps/min" on shallow reefs (<20 m). Diel cycles varied "depending on site, season, and year". Linked to temperature, pH, wind, lunar phase and light. Frequency range not given in the abstract. | High (range not given) | (b)/(c). From the abstract only; I could not check how the sources were assigned. | LC26, Zanzibar and Mozambique (abstract only) |
| Fish, unidentified sonotypes | Croak; growl | Croak 50–850 Hz (109 detections). Growl 50–1000 Hz (82 detections). | **Low**, with upper edges in the gap | (b). Putative fish. Preprint. | W25p, Lamu. Inconsistency: the text says Kenya had 5 sonotypes, but Supp. Table 2 shows detections for only 3 (snap, croak and growl). |
| Fish: habitat pattern | Night fish sounds and number of sound types | As above | Low | (b). Preprint. | W25p, Lamu. The number of fish sound types was 77% higher on healthy reefs and 131% higher on early-stage restored reefs than on degraded reefs. Night fish sounds were about 2573% higher on early-stage restored reefs; healthy reefs did not differ significantly from degraded. |
| Grazing scrape (parrotfish) | n/a | **Not found in the Kenyan dataset** | n/a | n/a | W25p: "'Scrape', indicative of parrotfish grazing, was not found in the Kenyan dataset" |
| Fish, unidentified call types (wider western Indian Ocean) | 15 distinct fish call types, heard and seen in spectrograms | Analysis limited to 0–1 kHz, "typically dominated by fish sounds". The paper states that above 1 kHz is "largely dominated by invertebrates", citing an earlier study. | Low (and part of the gap) | (b) for the fish calls; (c) for the band statement | Cr26, Cousin Island, Seychelles |
| Tidal flow | Water-flow noise during a strong new-moon tide | Range not given | Unknown | Observed; the contaminated recordings were removed | Cr26, Seychelles |
| Boats and other human noise | Human-made sound in 3 of 576 recordings | Range not given | Unknown | Observed and removed | Cr26, Seychelles. No peer-reviewed Kenya boat-noise study found. |
| Humpback whale song (*Megaptera novaeangliae*) | Song | Range not given | Not established | Not usable | No peer-reviewed Kenyan acoustic study found. Kenyan press reports July–September presence and hydrophones at Watamu: news, not peer reviewed. Ceyrac et al. 2018 (WIOJMS, La Réunion): song mid-June to early September, peaking mid-July and early August (**snippet only, not read**). Mwang'ombe et al. 2021 (*Frontiers in Marine Science*, Kenya; read) contains no acoustic data and gives no humpback months. |

**Confidence and gaps (Kenya)**
- **Confidence is low for Mombasa specifically.**
  - The only Kenyan reef soundscape data I found are in a preprint, from Lamu, not Mombasa.
  - The East African snapping shrimp chapter gives no frequency range in its abstract.
- **Shrimp dominate the Kenyan data.** In W25p, snaps are about 500 times more common than any fish sonotype.
- **Fish sound diversity in Kenya** was the lowest of the five projects, tied with Mexico.
- **No parrotfish scrape was found in Kenya.**
- **Whale song season** for the Kenyan coast has no peer-reviewed acoustic source that I could read. Leave it out, or say it is unverified.
- **Suggested app wording:** "No published soundscape study covers reefs near Mombasa. On the nearest studied Kenyan reefs (Lamu archipelago; preprint, not yet peer reviewed), sound between 2 and 7 kHz is dominated by snapping shrimp, with few low-frequency fish sounds detected (croaks and growls) and no grazing scrapes [Williams et al. 2025, preprint]."

---

## General studies from elsewhere that back up the band attributions

| Source | Sound type | Frequency range as reported | App band | Evidence type | Citation and place |
|---|---|---|---|---|---|
| Reef fish, 45 species (damselfish, surgeonfish, butterflyfish, triggerfish, goatfish, parrotfish, wrasses and others) | Pulsed social and courtship sounds | "<100 to 1000 Hz with the majority of peak frequencies between 100 and 300 Hz" | **Low** | **(a).** Recorded by divers on rebreathers with video | Tricas & Boyle 2014, Puakō area, west Hawai'i Island, USA (read in full) |
| Parrotfish feeding (*Chlorurus spilurus*, *Scarus psittacus*, *S. rubroviolaceus*); black triggerfish *Melichthys niger* | Scrapes from teeth biting hard substrate | Abstract: feeding sounds "in a higher frequency band (2−6 kHz)". Parrotfish scrapes peak at 1277–3387 Hz, last 87–181 ms, and have upper bandwidth quartiles up to 6157–8860 Hz. Triggerfish scrape peaks at 3973 Hz. | **High** (some energy in the gap) | **(a).** Video-confirmed | Tricas & Boyle 2014, Hawai'i |
| Snapping shrimp (Alpheidae) | Snaps | Mean peak frequency "consistently below 5 kHz" with −3 dB bandwidth below 10 kHz. Energy reaches beyond 100–200 kHz, with "significant energy below 1 kHz". The paper reports a 2–5 kHz peak range for Kaneohe Bay, Hawaii (Au & Banks 1998). | Spans; peak in **High** | (b)/(c) for the band attribution; the snap acoustics were measured at the study sites | Song et al. 2023, south-east China coast (read in full; Au & Banks 1998 not read directly) |
| Sea urchin feeding (*Evechinus chloroticus*), New Zealand | Scraping amplified by the urchin's shell acting as a resonator; dawn and dusk choruses | 800–2800 Hz | **Gap**, reaching into High | Snippet only, not read | Radford et al. 2008. Not used as a primary source; no urchin evidence was found for any of the three regions. |

---

## Reference list

### Same-place studies: South Sulawesi
1. **Lamont TAC, Williams B, Chapuis L, Prasetya ME, Seraphim MJ, Harding HR, May EB, Janetski N, Jompa J, Smith DJ, Radford AN, Simpson SD (2022).** "The sound of recovery: Coral reef restoration success is detectable in the soundscape." *Journal of Applied Ecology* 59(3): 742–756. Published online 7 Dec 2021. doi:10.1111/1365-2664.14089.
   - Place: Badi and Bontosua Islands, Spermonde Archipelago, South Sulawesi (4°56.9′S, 119°18.1′E).
   - Read in full (Essex repository PDF).
2. **Williams B, Lamont TAC, Chapuis L, Harding HR, May EB, Prasetya ME, Seraphim MJ, Jompa J, Smith DJ, Janetski N, Radford AN, Simpson SD (2022).** "Enhancing automated analysis of marine soundscapes using ecoacoustic indices and machine learning." *Ecological Indicators* 140: 108986. doi:10.1016/j.ecolind.2022.108986.
   - Place: Pulau Badi, Pulau Bontosua and Salisi, Spermonde.
   - Read in full.
3. **Williams B, Balvanera SM, Sethi SS, Lamont TAC, Jompa J, Prasetya M, Richardson L, Chapuis L, Weschke E, Hoey A, Beldade R, Mills SC, Haguenauer A, Zuberer F, Simpson SD, Curnick D, Jones KE (2025).** "Unlocking the soundscape of coral reefs with artificial intelligence: pretrained networks and unsupervised learning win out." *PLOS Computational Biology* 21(4): e1013029. doi:10.1371/journal.pcbi.1013029.
   - Places: Bontosua and Badi, South Sulawesi; Lizard Island, Australia; Mo'orea, Tikehau and Tahiti, French Polynesia.
   - Read the main text on PMC (PMC12064026).

### Multi-region preprint and dataset (Indonesia, Kenya, Maldives)
4. **Williams B, Mars Coral Restoration Project Monitoring Team, Naseem A, Nava G, Roberts A, Nicholson F, du Luart A, Erasmus D, Stoole O, Whittick A, Gibb R, Razak TB, Lamont TAC, Simpson SD, Curnick DJ, Jones KE (2025).** "Evidence of ecosystem process recovery across a large-scale coral reef restoration programme using AI accelerated soundscape analysis." *bioRxiv*, doi:10.1101/2025.09.24.678197.
   - **Preprint, not peer reviewed.** I read v1 (26 Sep 2025) in full, including the supplementary tables, and checked v3 (6 Oct 2025).
   - Places: Bontosua area, Indonesia; Lamu County, Kenya; Maldives Coral Institute sites, Maldives; plus Australia and Mexico.
5. **Williams B, Jones K (2025).** "Coral Reef Soundscapes from a Global Restoration Programme." UCL Research Data Repository (dataset). doi:10.5522/04/29958062.v2.
   - I read the description through the figshare API and the `study_sites_map.kml` site coordinates.
   - Dataset facts: 16 kHz, Oct 2021–Jun 2023, CC BY 4.0.

### Maldives and Laccadive–Maldives–Chagos Ridge
6. **Chapuis L, Lin T-H, Williams B, Lamont TAC, Karkarey R, Nava-Martínez GG, Naseem AMR, Radford AN, Simpson SD (2025).** "A universal symphony: coral reef fish calls exhibit consistent acoustic characteristics across different bioregions." *Frontiers in Remote Sensing* 6. doi:10.3389/frsen.2025.1522641.
   - Places: Fulhadhoo, Maldives; Sulawesi, Indonesia; Lakshadweep, India; Xcalak, Mexico; Moorea, French Polynesia; Lizard Island, Australia.
   - Read via the publisher's HTML. The last ~16% of the page was not read.
7. **Panicker D, Stafford KM (2023).** "Temporal variability of a soundscape near a mid-oceanic atoll in the northern Indian Ocean." *Progress in Oceanography* 214: 103033. doi:10.1016/j.pocean.2023.103033.
   - Place: Kavaratti Atoll, Lakshadweep, India (N10°31.98′ E72°36.53′ and N10°34.83′ E72°37.86′).
   - I read the abstract (via OpenAlex). For details, I read the full text of the corresponding chapter 5 of Panicker D (2022), *Understanding cetacean community composition and distribution in Lakshadweep waters, Northern Indian Ocean*, PhD dissertation, University of Washington (digital.lib.washington.edu).

### Western Indian Ocean (nearest to Kenya)
8. **Lillis A, Caputo M (2026).** "Spatiotemporal Variation in Snapping Shrimp Sound Production in Eastern Africa Coral Reef Soundscapes." In Popper AN, Sisneros JA, Lepper PA, Vigness-Raposa KJ (eds), *The Effects of Noise on Aquatic Life IV*. Springer, Cham. doi:10.1007/978-3-031-94229-7_86-1.
   - Places: Chumbe Island Coral Park and Jambiani, Zanzibar, Tanzania; Vilankulo/Bazaruto, Mozambique.
   - Abstract only.
9. **Croasdale EM, Saponari L, Dale C, Shah N, Williams B, Lamont TAC (2026).** "Coral restoration alters reef soundscapes but machine learning and manual analyses suggest different recovery rates." *PLOS One* 21(5): e0347307. doi:10.1371/journal.pone.0347307.
   - Place: Cousin Island Special Reserve, Seychelles.
   - Read in full.
10. **Mwang'ombe MG, Spilsbury J, Trott S, Nyunja J, Wambiji N, Collins T, Gomes I, Pérez-Jorge S (2021).** "Cetacean Research and Citizen Science in Kenya." *Frontiers in Marine Science* 8. doi:10.3389/fmars.2021.642399.
    - Place: Kenyan coast (Malindi-Watamu and Kisite-Mpunguti MPAs).
    - Read. No acoustic content; cited only to show that whale-song timing for Kenya has no peer-reviewed acoustic source.

### General and comparative studies from elsewhere
11. **Tricas TC, Boyle KS (2014).** "Acoustic behaviors in Hawaiian coral reef fish communities." *Marine Ecology Progress Series* 511: 1–16. doi:10.3354/meps10930.
    - Place: west Hawai'i Island, USA.
    - Read in full.
12. **Song Z, Ou W, Su Y, Li H, Fan W, Sun S, Wang T, Xu X, Zhang Y (2023).** "Sounds of snapping shrimp (Alpheidae) as important input to the soundscape in the southeast China coastal sea." *Frontiers in Marine Science* 10. doi:10.3389/fmars.2023.1029003.
    - Places: Xiamen Bay, Zhao'an Bay, Daya Bay and the Pearl River estuary, China.
    - Read via the publisher's HTML.

### Seen but not used as primary sources (snippet only, not read)
- **Au WWL, Banks K (1998).** "The acoustics of the snapping shrimp *Synalpheus parneomeris* in Kaneohe Bay." *Journal of the Acoustical Society of America* 103: 41–47. doi:10.1121/1.423234. Known only as cited by W22 and Song et al. 2023.
- **Elise S, et al. (2019a).** *Ecological Indicators* 107: 105627. doi:10.1016/j.ecolind.2019.105627. Cited by W22 for "2–7 kHz = snapping shrimp".
- **Elise S, et al. (2019b).** *Ecological Indicators* 107: 105623. doi:10.1016/j.ecolind.2019.105623. Place: Europa Island. Snippet only.
- **Radford CA, et al. (2008).** The urchin (*Evechinus*) chorus study, 800–2800 Hz, New Zealand. Snippet only; exact citation not verified.
- **Ceyrac L, et al. (2018).** Humpback whale passive acoustic monitoring, La Réunion, *Western Indian Ocean Journal of Marine Science* special issue 1/2018. Snippet only.
- **Lamont TAC, et al. (2022).** "HydroMoth: Testing a prototype low-cost acoustic recorder for aquatic environments." *Remote Sensing in Ecology and Conservation* 8(3): 362–378. doi:10.1002/rse2.249. Search summary only; field location not confirmed.

---

## Reported sound sources on coral reefs: Great Barrier Reef and Society Islands

Literature review for ReefRadar site text. This is about what published studies attribute reef sound to in each region. It does not identify the sources in any ReefRadar recording.

Compiled 2026-12-18.

## How to read the tables

**App bands:**
- Low: 50 to 800 Hz.
- High: 2 to 7 kHz.
- Gap: 0.8 to 2 kHz, which is in neither band.
- Recordings stop at 8 kHz.

**Evidence types:**
- **a.** The study itself identified the source in its own recordings. This covers video, hand-held or caged animals, recorded passes of known boats, observed rain, and singing whales detected on a hydrophone.
- **b.** The authors inferred or assumed the source from the sound's features, its timing or the literature. They did not confirm it on site.
- **c.** A general or textbook claim, or background the paper cites but did not test.

**Reading status.** Every paper cited was opened. The tag on each citation says how much was read:
- **[full]**: full text read.
- **[abstract]**: abstract or official record only.
- **[snippet only, not read]**: seen only in a search snippet. Not used as a primary source.

**Where the app's bands come from.** The bands 50–800 Hz and 2–7 kHz match the two bands defined by Lamont et al. (2022) for MARRS restoration reefs in Spermonde, Sulawesi, Indonesia. That paper says fish calls are "predominantly pitched lower than 800 Hz" and that the higher band is "likely to have been dominated by invertebrate sounds". It also notes that snapping sounds are broadband and fall in both bands. [full; Indonesia, not either region below]

---

## 1. Great Barrier Reef, Australia

### Where the app's GBR recordings come from (MARRS)

The MARRS soundscape dataset is "Coral Reef Soundscapes from a Global Restoration Programme" (Williams, Jones et al. 2025, UCL Figshare, doi:10.5522/04/29958062.v2). It includes an Australian project.

**What the dataset and its preprint report** (Williams et al. 2025, bioRxiv) [full text and supplementary tables]:
- **Hardware and settings:** HydroMoth recorders sampling at 16 kHz, which explains why the audio stops at 8 kHz. Duty cycle was 1 minute in 4.
- **Placement:** 1.2–4 m depth at low tide, about 0.5 m above the bottom.
- **Dates:** about one month per project, between October 2021 and June 2023. The Australian dates are not given separately.
- **Australian sites:** 3 degraded (cyclone damage), 3 healthy and 1 mid-stage restored (32 months).
- **Where they are:** the paper names no reef in its methods. The acknowledgements thank Reef Magic and GBR Biology for permits, thank the Gunggandji people as Traditional Custodians of the Sea Country, and mention installing reef stars on Moore Reef.

So the MARRS GBR sites are best placed at **Moore Reef, a mid-shelf reef off Cairns**, about 250 km south of Lizard Island.

**Nearest acoustically studied reefs:**
- Lizard Island (14.7°S): the best-studied, used in most papers below.
- Feather Reef (17.5°S): mid-shelf, about 75 km south-southeast of Moore Reef (computed from the reefs' coordinates).
- Cowley Beach (nearshore, central GBR).

### Table

| Source | Sound type | Frequency range as reported | App band | Evidence | Citation and exact place |
|---|---|---|---|---|---|
| Snapping shrimp (Alpheidae) | Snaps: broadband "crackle" of clicks | 2.5 to 200+ kHz background crackle in the Feather Reef dusk recording. Night snap rate counted by amplitude-threshold detection; the paper gives no snap frequency range. | High (also reaches Low, being broadband) | b | Simpson et al. 2004 [full]: dusk recording at Feather Reef, mid-shelf GBR (17°32′S, 146°21′E), broadcast at Lizard Island. Gordon et al. 2018 [full]: snap rate in nocturnal recordings, lagoon SW of Lizard Island Research Station; attributes snaps to Alpheidae via cited literature. |
| Snapping shrimp ("Snap" sonotype) | Short fullband snap | 0–8000 Hz (whole recording band). Only snaps unbroken across 0–8 kHz were counted. 29,722 detections in the Australian project. | High and Low (broadband) | b (expert-annotated sonotype; no video) | Williams et al. 2025 [full; preprint, not peer reviewed]: MARRS sites, Moore Reef area, GBR |
| Snapping shrimp, single-animal measurement (reference only) | Click | Spectral peak 2–5 kHz, energy to 200 kHz | High | a (caged shrimp) | Au & Banks 1998 [abstract]: *Synalpheus paraneomeris*, Kaneohe Bay, Hawaii. Not GBR. |
| Parrotfish (Scaridae) grazing ("Scrape" sonotype) | Scraping or crunching bites on hard substrate | 0–8000 Hz (broadband), about 0.1 s. 4,496 detections in Australia. | Both bands and the gap | b (authors link scrapes to excavating grazers; no video) | Williams et al. 2025 [full; preprint]: MARRS, Moore Reef area. Diel pattern of bite sounds: Tricas & Boyle 2021 [abstract], Hawaii, not GBR. |
| Nocturnal planktivorous fishes; authors name Holocentridae (squirrelfish/soldierfish) and Priacanthidae (bigeyes) | "Pops" (5–28 ms) forming evening choruses | Mean spectral peak 550 Hz (normal 500–750 Hz). Chorus can influence noise from 100 Hz to 3 kHz. Dusk to dawn, loudest just after dusk. Louder near new moon and in austral summer. | Low; the chorus tail reaches the gap and the bottom of High | b ("It is believed that…") | McCauley & Cato 1998 [abstract; conference abstract]: reefs of the northern GBR |
| Same chorus, described at Feather Reef / Lizard Island | Chorus of pops, plus "pops, grunts and gurgles" | Spectral peak 600–800 Hz | Low, edging into the gap | b (cites R. McCauley unpublished data) | Simpson et al. 2004 [full]: Feather Reef recording, compared with Lizard Island |
| Fish, four dominant call types | Choruses and isolated calls: "knocking", "drumming", "trumpet", "pop" | Knock and drum peaks 350–450 Hz; trumpet 800–1500 Hz; pop 400–700 Hz. Highest calling in austral summer, mostly at night. | Low; trumpet falls in the gap | b (fish sources from call structure; species not named) | McCauley & Cato 2000 [abstract]: "central section of the GBR". McCauley & Cato 2001 [abstract; conference abstract]: off Cowley Beach, nearshore central GBR |
| Bigeye fish (*Pempheris adspersa* or other Pempheridae) | Chorus I | 400–700 Hz. Peaks at sunset and again just before sunrise; increases from September into summer. | Low | b (speculation from earlier literature) | McWilliam et al. 2017 [full]: Lizard Island, 6–30 m |
| Batfish (*Platax* sp.) | Chorus IV | 90–150 Hz. From sunset until about 2 h after sunrise. | Low | b (from a Western Australian study) | McWilliam et al. 2017 [full]: Lizard Island |
| Coral trout (*Plectropomus leopardus*, Serranidae), tentative | Chorus V | About 150–500 Hz. After sunset; November 2015 only, near a known spawning aggregation; peaks on falling tide. | Low | b ("plausible"; no recordings of coral trout calling exist) | McWilliam et al. 2017 [full]: Lizard Island (Big Vicky's and South Island sites) |
| Possibly Sciaenidae, Scorpaenidae, Callionymidae or Ariidae | Chorus VI | 260–350 Hz. Starts 1–2 h before sunrise; December to February. | Low | b (from a thesis) | McWilliam et al. 2017 [full]: Lizard Island |
| Unidentified fishes | Choruses II and III, plus many discrete calls | II: 340–360 Hz (about 360–380 Hz in 2016), from sunset for about 2–3 h. III: 20–280 Hz, about 1 h after sunset. | Low | b (fish assumed; source "undocumented") | McWilliam et al. 2017 [full]: Lizard Island |
| Fish, unspecified ("putative fish" sonotypes) | Pulse knock (150–750 Hz), Oink (50–1000 Hz), Pulse purr (300–600 Hz), Moan (100–1000 Hz), Growl (50–1000 Hz) | Ranges as given; the Australian project had 23,426 / 9,792 / 9,098 / 117 / 177 detections. Night-time fish sounds rose 91% on mid-stage restored vs degraded reefs. | Low (Oink, Moan and Growl reach the bottom of the gap) | b (expert-labelled, "broadly similar to" published sounds; no species) | Williams et al. 2025 [full; preprint]: MARRS, Moore Reef area |
| Fish and possibly sea urchins | Regular evening choruses | Most energy 400 Hz–4 kHz; peaks mainly at 800 Hz, 1.6–2 kHz and 3 kHz. For a few hours in the evening. | Gap mainly, plus Low and High | b ("possibly fish or sea urchins") | Cato 1978 [abstract]: tropical waters near Australia (east Indian Ocean, west Pacific, Timor Sea). Not specifically a GBR reef. |
| Fish with swimbladders (overall) | Choruses | 50 Hz–2 kHz at a fixed GBR site | Low and gap | b | Cato & McCauley 1993 [abstract; conference abstract]: "a fixed location in the Great Barrier Reef" |
| Motorboats (5 m aluminium boats, 30 hp 2-stroke and 4-stroke outboards) | Engine noise during passes | Louder than ambient across all analysed frequencies (0–3 kHz). Engine noise near 200 Hz persisted through a whole 30 s pass for 2-stroke boats. No range above 3 kHz was analysed. | Low and gap confirmed; High not measured | a (recorded passes of known boats) | McCormick et al. 2018 [full]: Casuarina Beach, Lizard Island. Simpson et al. 2016 [full]: same boat type, Lizard Island; frequency content not given in the text. |
| Humpback whale (*Megaptera novaeangliae*) | Song; male singers on breeding grounds | Song energy mostly 100–4000 Hz. Harmonics extend beyond 24 kHz (Hawaii). On the GBR in winter, June to September; peak sightings July–August. Satellite tags show whales reach waters off Port Douglas and Cairns. | Low, gap and lower High | a for season and presence (sightings, tags). Song frequency is from east Australia (a) and Hawaii (a), not from GBR reefs. | Season: Smith et al. 2012 [full], GBR Marine Park. Frequency: Mednis 1991 [full], song recorded off Stradbroke Island, 27°S; Au et al. 2006 [abstract], Hawaii. |
| Rain | Surface rain noise | Open-ocean model covers 0.5–50 kHz for 2–200 mm/h rain | Gap and High mainly | c for reefs. a for open ocean, tropical Pacific. | Ma et al. 2005 [abstract]. McWilliam et al. 2017 left rain out of its analysis because there was little rain at Lizard Island. |
| Wind and waves | Surface noise, breaking waves | Open-ocean model for 2–14 m/s wind, 0.5–50 kHz. No GBR reef value found. | Range not given for GBR reefs | c | Ma et al. 2005 [abstract], tropical Pacific open ocean |

### Confidence and gaps (GBR)

**Strongest:**
- Fish dominate the 50–800 Hz band on GBR reefs. Several independent studies describe evening and night choruses at Lizard Island, Feather Reef and Cowley Beach, with peaks of roughly 100–750 Hz. They are loudest just after dusk and in the austral summer.
- Snapping shrimp produce the broadband crackle that fills the 2–7 kHz band.

**Limits on attribution:**
- Every fish source on the GBR is assigned by inference (type b). None is confirmed by video or tank recordings at a GBR site.
- Even the Holocentridae/Priacanthidae chorus is "believed".
- The coral trout chorus is only "plausible".
- The McCauley & Cato 1998 and 2001 items are conference abstracts. The 2000 paper was read as an abstract only.

**MARRS-specific evidence** (Williams et al. 2025):
- This is the only source from the same recorders and band (0–8 kHz).
- It is a preprint, not peer reviewed.
- Its sonotypes are expert-labelled, with no species.
- "Scrape" (parrotfish grazing) and "Snap" are broadband 0–8 kHz, so they show up in both app bands.

**Gaps:**
- No GBR reef study read reports sea urchin sounds, rain or wave noise as measured sources.
- No GBR reef study read gives boat noise above 3 kHz.
- No acoustic study read covers Moore Reef itself.
- Whale song on reef recorders is not reported in the GBR reef studies read. Moore Reef recordings made in June–September could contain it, since whales reach Cairns waters (Smith et al. 2012).

**Not found:**
- A GBR reef soundscape paper by "Mann", so none is cited.
- The full text of McWilliam et al. 2018 (Bioacoustics, Lizard Island). I saw only a snippet citing chorus levels of about 120 dB re 1 µPa rms in 450–650 Hz. [snippet only, not read]
- The full text of Simpson et al. 2008 (Animal Behaviour, Lizard Island). Snippets say it split reef noise at 570 Hz into "fish" (below 570 Hz) and "invertebrate" (570–2000 Hz) components. [snippet only, not read]

**Suggested app wording (GBR):**
> In published studies of GBR reefs (mostly Lizard Island and nearby mid-shelf reefs), sound between 50 and 800 Hz has been attributed mainly to fish choruses at dusk and night, with sources suggested but not confirmed, such as squirrelfish, bigeyes and batfish. Sound between 2 and 7 kHz has been attributed mainly to snapping shrimp (Alpheidae).

### References (GBR)

1. Williams B, Naseem A, Nava G, Roberts A, Nicholson F, du Luart A, Erasmus D, Stoole O, Whittick A, Gibb R, Razak TB, Lamont TAC, Simpson SD, Curnick DJ, Jones KE, et al. (2025). Evidence of ecosystem process recovery across a large-scale coral reef restoration programme using AI accelerated soundscape analysis. *bioRxiv* (preprint). doi:10.1101/2025.09.24.678197. MARRS sites in Australia (GBR; Moore Reef per acknowledgements), Indonesia, Kenya, Mexico and the Maldives. [full, including supplementary tables 1–2]
2. Williams B, Jones K, et al. (2025). Coral Reef Soundscapes from a Global Restoration Programme [dataset]. University College London. doi:10.5522/04/29958062.v2. [record read]
3. McWilliam JN, McCauley RD, Erbe C, Parsons MJG (2017). Patterns of biophonic periodicity on coral reefs in the Great Barrier Reef. *Scientific Reports* 7:17459. doi:10.1038/s41598-017-15838-z. Lizard Island, northern GBR. [full, PMC5727085]
4. McCauley RD, Cato DH (2000). Patterns of fish calling in a nearshore environment in the Great Barrier Reef. *Philosophical Transactions of the Royal Society B* 355:1289–1293. doi:10.1098/rstb.2000.0686. Central GBR. [abstract]
5. McCauley RD, Cato DH (1998). Evening fish choruses near coral reef systems in the Great Barrier Reef, Australia. *Journal of the Acoustical Society of America* 103:2864 (meeting abstract). doi:10.1121/1.421614. [abstract]
6. McCauley RD, Cato DH (2001). Separation of the acoustic "sound space" by nearshore fishes in the Great Barrier Reef, Australia. *Journal of the Acoustical Society of America* 109:2391 (meeting abstract). doi:10.1121/1.4744432. Cowley Beach. [abstract]
7. Cato DH (1978). Marine biological choruses observed in tropical waters near Australia. *Journal of the Acoustical Society of America* 64:736–743. doi:10.1121/1.382038. [abstract]
8. Cato DH, McCauley RD (1993). Recent work on biological choruses in Australian waters. *Journal of the Acoustical Society of America* 93:2417 (meeting abstract). doi:10.1121/1.405917. [abstract]
9. Simpson SD, Meekan MG, McCauley RD, Jeffs A (2004). Attraction of settlement-stage coral reef fishes to reef noise. *Marine Ecology Progress Series* 276:263–268. doi:10.3354/meps276263. Recording from Feather Reef; experiments at Lizard Island. [full]
10. Gordon TAC, Harding HR, Wong KE, Merchant ND, Meekan MG, McCormick MI, Radford AN, Simpson SD (2018). Habitat degradation negatively affects auditory settlement behavior of coral reef fishes. *PNAS* 115(20):5193–5198. doi:10.1073/pnas.1719291115. Lagoon SW of Lizard Island Research Station. [full, PMC5960293]
11. McCormick MI, Allan BJM, Harding H, Simpson SD (2018). Boat noise impacts risk assessment in a coral reef fish but effects depend on engine type. *Scientific Reports* 8:3847. doi:10.1038/s41598-018-22104-3. Casuarina Beach, Lizard Island. [full, PMC5832755]
12. Simpson SD, Radford AN, Nedelec SL, Ferrari MCO, Chivers DP, McCormick MI, Meekan MG (2016). Anthropogenic noise increases fish mortality by predation. *Nature Communications* 7:10544. doi:10.1038/ncomms10544. Lizard Island. [full, PMC4748250]
13. Smith JN, Grantham HS, Gales N, Double MC, Noad MJ, Paton D (2012). Identification of humpback whale breeding and calving habitat in the Great Barrier Reef. *Marine Ecology Progress Series* 447:259–272. doi:10.3354/meps09462. [full]
14. Mednis A (1991). An acoustic analysis of the 1988 song of the humpback whale, *Megaptera novaeangliae*, off east Australia. *Memoirs of the Queensland Museum* 30(2):323–332. No DOI. Stable URL: https://archive.org/details/biostor-245696. Off Stradbroke Island, Queensland. [full]
15. Au WWL, Pack AA, Lammers MO, Herman LM, Deakos MH, Andrews K (2006). Acoustic properties of humpback whale songs. *Journal of the Acoustical Society of America* 120(2):1103–1110. doi:10.1121/1.2211547. Hawaii. [abstract]
16. Au WWL, Banks K (1998). The acoustics of the snapping shrimp *Synalpheus parneomeris* in Kaneohe Bay. *Journal of the Acoustical Society of America* 103:41–47. doi:10.1121/1.423234. Hawaii. [abstract]
17. Tricas TC, Boyle KS (2021). Parrotfish soundscapes: implications for coral reef management. *Marine Ecology Progress Series* 666:149–169. doi:10.3354/meps13679. Hawaii. [abstract]
18. Ma BB, Nystuen JA, Lien R-C (2005). Prediction of underwater sound levels from rain and wind. *Journal of the Acoustical Society of America* 117:3555–3565. doi:10.1121/1.1910283. Tropical Pacific open ocean. [abstract]
19. Lamont TAC, Williams B, Chapuis L, Prasetya ME, Seraphim MJ, Harding HR, May EB, Janetski N, Jompa J, Smith DJ, Radford AN, Simpson SD (2022). The sound of recovery: coral reef restoration success is detectable in the soundscape. *Journal of Applied Ecology* 59(3):742–756. doi:10.1111/1365-2664.14089. Spermonde, Indonesia; cited here for the band definitions only. [full]
20. McWilliam JN, McCauley RD, Erbe C, Parsons MJG (2018). Soundscape diversity in the Great Barrier Reef: Lizard Island, a case study. *Bioacoustics* 27(3):295–311. doi:10.1080/09524622.2017.1344930. [snippet only, not read; not used as a primary source]
21. Simpson SD, Meekan MG, Jeffs A, Montgomery JC, McCauley RD (2008). Settlement-stage coral reef fish prefer the higher-frequency invertebrate-generated audible component of reef noise. *Animal Behaviour* 75:1861–1868. doi:10.1016/j.anbehav.2007.11.004. [snippet only, not read; not used as a primary source]

---

## 2. Society Islands, French Polynesia (Bora-Bora; Moorea)

### Where the app's Bora-Bora recordings come from (CoralSoundExplorer)

The CoralSoundExplorer dataset (Rouch 2024, Zenodo, doi:10.5281/zenodo.14577064) supports Minier et al. (2025), *PLoS Computational Biology* [full]. That paper describes the three sites:

| App site | Paper's habitat | Coordinates | Depth | Setting |
|---|---|---|---|---|
| Tourist | Fringing reef | 16°32′11.5″S, 151°43′30.6″W | 1 m | Snorkelling site, healthy coral, high fish richness |
| Undisturbed | Barrier reef | 16°31′47.0″S, 151°47′19.8″W | 2 m | Few boats, high coral cover |
| Boat | Channel | 16°30′7.4″S, 151°46′5.4″W | 5 m | Deep sandy channel with intense boat traffic |

**Recording details:**
- Dates: 16 Nov, 22 Nov and 12 Dec 2022, each for 24 h.
- Duty cycle: 1 minute every 10 minutes.
- Recorders: SNAP recorders with HTI-96-Min hydrophones, sampling at 44.1 kHz.
- Placement: on sand beneath a coral head at all sites.

**Matching earlier study.** These coordinates are exactly those of three of the four sites in Minier et al. (2023, *Marine Biology*), recorded in February–April 2021, when there was little tourism or boat traffic:

| App site | Minier et al. 2023 site | Live coral cover |
|---|---|---|
| Tourist | FR1, fringing reef | 67% |
| Undisturbed | BR2, barrier reef | 32% |
| Boat | C1, channel reef | 32% |

So the 2023 paper gives site-specific frequency results for the same places.

### Table

| Source | Sound type | Frequency range as reported | App band | Evidence | Citation and exact place |
|---|---|---|---|---|---|
| Snapping shrimp | Impulsive clicks / "shrimp sounds" | No range given. Night soundscape clusters at all three sites are "very rich in impulsive sounds mostly due to shrimp activity". Night rise in sound level is mainly due to shrimp. | High (from other sources below) | b (identified by sound character; no video) | Minier et al. 2025 [full]: the three app sites, Bora-Bora lagoon, Nov–Dec 2022 |
| Invertebrates, mainly snapping shrimp, plus urchins, lobsters and crabs as general contributors | High-frequency band | Band 2–10 kHz "known to be dominated by invertebrate sonic activities". Peak frequency 5.1–6.2 kHz (day) and 5.3–6.3 kHz (night) at barrier and channel sites; 3.7 kHz at the fringing (tourist) site, which was loudest. No significant day/night difference. | High | c for the attribution (cited literature). Peak frequencies were measured at the sites. | Minier et al. 2023 [full]: FR1 = tourist, BR2 = undisturbed, C1 = boat, plus BR1; Bora-Bora lagoon, Feb–Apr 2021 |
| Benthic invertebrates (snapping shrimp the presumed main source) | Broadband transient sounds, "acoustic mass phenomena" | Mainly 3.5–5.5 kHz; also analysed 6–8, 10–13, 14–17 kHz. Louder at night, with peaks at dusk and dawn; 3.5–5.5 kHz sounds about 8% more frequent at night. | High | b (band attributed by signal type; the shrimp claim cites literature) | Raick et al. 2021 [full]: north coast of Moorea, outer slope (fixed station 12 m deep) and offshore transects |
| Snapping shrimp | High band | 2–10 kHz band "typically dominated by snapping shrimp". All 8 sites louder at night in this band; levels rise at dusk (17:00–19:00) and fall at dawn (05:00–07:00). | High | c (cited) for the source; day/night pattern measured | Bertucci et al. 2016 [full]: 8 outer-slope sites, 10 m, north coast of Moorea |
| Fish (general) | Low-frequency band | Fish sounds "mostly concentrated at low frequencies (< 1 kHz)". Daytime clusters at the tourist and undisturbed sites have "a higher presence of low frequencies". | Low (some into the gap) | b | Minier et al. 2025 [full]: the three app sites |
| Fish (general); damselfishes (Pomacentridae) named for daytime calls | Low band | Band 50 Hz–2 kHz "known to be dominated by fish sounds". Peak frequency 230–260 Hz by day at barrier and channel sites, 350 Hz at the fringing (tourist) site. Night: 314 Hz (FR1), 259–261 Hz (barrier), 168 Hz (channel). Peak frequency rose with live coral cover by day. | Low | c (cited) for the source; peaks measured | Minier et al. 2023 [full]: same sites as above |
| Fish chorus | Chorus | 200–500 Hz. Louder by day (daytime peak 400–500 Hz); night peaks 250–280 Hz; occasional peaks at dusk and dawn. | Low | b | Raick et al. 2021 [full]: Moorea north coast |
| Triggerfishes (Balistidae) | "Type 1" pulsed sound | Dominant frequency 305 ± 191 Hz; daytime (10:00–18:00) | Low | b (matched to earlier recordings of Polynesian species) | Bertucci et al. 2020 [full]: Tiahura MPA, Moorea north coast, fore reef 20 m, Mar–Apr 2015 |
| Damselfishes (Pomacentridae) | "Type 2" pulse series | Dominant frequency 594 ± 83 Hz; mostly day | Low | b | Bertucci et al. 2020 [full]: same site |
| Squirrelfishes/soldierfishes (Holocentridae) | "Type 3" fast pulse series | Dominant frequency 552 ± 38 Hz; day and night, peaking 16:00–18:00 | Low | b | Bertucci et al. 2020 [full]: same site |
| Holocentridae, six species | Knocks, grunts, growls, thumps, staccatos in 6 behavioural contexts | No numeric frequency range in the text read (frequency values are in tables not seen); recordings band-passed 50–1000 Hz. Daytime only. | Low (from the filter used; range not given) | a (field video plus hydrophone; hand-held fish) | Banse et al. 2024 [full text except the tables]: Moorea, plus Guam, Seychelles and Philippines |
| Groupers (Serranidae), tentative | "Boom series" (Type 5) | Dominant frequency 146 ± 33 Hz; dusk and early night (19:00–21:00) | Low | b | Bertucci et al. 2020 [full]: Moorea |
| Unknown fish | "Whoot" (Type 4) and slow booms, pulse series, knock series, creaks, growl, fast pulse series | Dominant frequencies 139–530 Hz. "Whoot" 216 ± 26 Hz, only 19:00–21:00. Night has up to 19 sound types vs 2–6 by day; sound counts peak 19:00–21:00. | Low | b (fish assumed) | Bertucci et al. 2020 [full]: Moorea |
| Fish, about 45 sound types at sunset; damselfish-like (FPT5), scorpionfish-like "kwa" (AS4, peak 847 ± 148 Hz), grouper-like tonal (AS1, below 700 Hz) | Pulse series, fast pulse trains, arched and frequency-modulated sounds | Analysed 0–2 kHz at sunset (17:00–19:00). Pulse series dominate at 20 m. Bora-Bora's 20 m fish sound community resembled those of atolls more than of Moorea. | Low; AS4 sits at the top of Low and into the gap | b | Raick et al. 2023 [full, author postprint]: outer slope at 20, 60 and 120 m, Bora-Bora, Moorea and 4 other islands, Mar 2018–Apr 2019. Not the lagoon app sites. |
| Vocal fish fauna (context) | — | 18 of 66 Moorea fish families have a species with demonstrated communicative sound; up to 32 of 66 when probable families are added | — | c (literature and anatomy review) | Parmentier et al. 2021 [full]: Moorea |
| Motorboats | Broadband passing-boat noise. Motorboat clusters show "distinct isolated frequency components". | No range given; the analysis used 70 Hz–2 kHz, "where most fish sounds and anthropogenic noises are found". The boat site's daytime soundscape is "strongly affected by boat traffic"; nights are much quieter. | Low and gap at least | a (passes identified in the recordings at the boat site) | Minier et al. 2025 [full]: boat site (channel), Bora-Bora |
| Motorboats (two 25 hp Yamaha outboards) | Boat passes | Average 88 ± 3 dB re 1 µPa; local maxima at 0.4 kHz, 0.9 kHz and 5 kHz (93 dB at 5 kHz) | Low, gap and High | a (recorded passes of known boats) | Lecchini et al. 2018 [full]: Opunohu Bay, Moorea lagoon, 10 m |
| Boats (general) | — | "Boat noise covers a large frequency band and may interfere with both bands" (20 Hz–2 kHz and 2–10 kHz) | Both | c | Bertucci et al. 2016 [full]: Moorea |
| Coastline human activity (tourism) | Anthropogenic sound events | Range not given in the abstract. The most tourist-used shoreline habitat was the most acoustically polluted; human sources dropped sharply at night. | Range not given | a/b (events sorted into biological, human, geological and unidentified) | Minier et al. 2023b [abstract only]: five shoreline habitats, Bora-Bora, Feb–Apr 2021. Not reef sites. |
| Rain | Broadband masking | No range given. Rain disturbed day 3 at the undisturbed and tourist sites. | Both bands (broadband) | a (rain event seen in the recordings) | Minier et al. 2025 [full]: Bora-Bora app sites. Open-ocean range: Ma et al. 2005 [abstract], 0.5–50 kHz. |
| Waves, swell, water flow | Hydrodynamic noise; breaking waves on the reef crest; flow in passes | No range given. High swell raised levels on transects. Waves "breaking on the reefs" listed as geophony. Pass and reef-crest flow linked to raised broadband levels. "Wind and waves" may fall in the low band. | Range not given | b (Raick 2021; Bertucci 2015); c (Bertucci 2016, uncited) | Raick et al. 2021 [full], Moorea; Minier et al. 2025 [full], Bora-Bora; Bertucci et al. 2015 [full], Moorea habitats; Bertucci et al. 2016 [full] |
| Humpback whale | Song from male singers | Season: seen in French Polynesia July to December. Hydrophone surveys September–November 1997–2002 detected singers at 16.4% of stations in the Leeward Islands (which include Bora-Bora); a whale sighted at Bora-Bora on 19 Oct 2002. Song energy mostly 100–4000 Hz (east Australia). Not mentioned in any Bora-Bora or Moorea reef soundscape paper read. | Low, gap and lower High | a (singers detected on hydrophone) for presence; c for the July–December season (cited); frequency from east Australia | Gannier 2004 [full]: Society, Austral and Tuamotu Islands. Garland et al. 2015 [full]: song recorded at Moorea 1998–2008, a distinct breeding population. Mednis 1991 [full] for frequency. |
| Sea urchins | — | Not reported as a measured source in any Society Islands study read. Minier et al. 2023 lists urchins only among general invertebrate contributors, citing work elsewhere. | High if present (range not given) | c | Minier et al. 2023 [full] |

### Confidence and gaps (Society Islands)

**Strongest.** The Bora-Bora picture is well grounded for the actual app sites, since the same three locations appear in Minier et al. (2023, 2025):
- The tourist (fringing-reef) site was the loudest of the four in both bands and had the lowest high-band peak frequency (3.7 kHz).
- Shrimp-dominated impulsive sound defines the night at all three app sites.
- Daytime at the boat site is dominated by boat traffic.

**Limits on attribution:**
- The 2–7 kHz attribution to snapping shrimp is everywhere either type b (recognised by sound character) or type c (cited). No Polynesian study read identifies shrimp species.
- The 50–800 Hz fish attribution is the best supported in the region. At Moorea, specific sound types are assigned by matching to earlier Polynesian recordings (Bertucci et al. 2020): triggerfish and damselfish by day, holocentrids at dusk, a possible grouper "boom" at night.
- Many night sound types, including the "whoot", have no known source.
- The video-based Holocentridae work (Banse et al. 2024) confirms holocentrid sound production at Moorea. Its frequency values are in tables I did not see.

**Differences between studies:**
- Raick et al. (2021) found the 200–500 Hz fish band louder by day on Moorea's outer slope.
- Bertucci et al. (2020) found more fish sound types and sounds at dusk and night.
- Minier et al. (2023) found no significant day/night difference in peak frequency at the Bora-Bora lagoon sites.
- The app text should not state one diel rule for fish.

**Other cautions:**
- The Raick et al. (2023) Bora-Bora data are from the outer slope (20–120 m), not the 1–5 m lagoon sites.
- Humpback whales were not mentioned in either Bora-Bora soundscape paper. The November–December 2022 recording dates fall inside the July–December whale season, so song cannot be ruled out, but none was reported.

**Gaps:**
- No study read gives a frequency range for rain, waves or snapping shrimp at Bora-Bora.
- No study read reports urchin or parrotfish-grazing sounds as measured sources in the Society Islands. Parrotfish scraping is documented elsewhere (Hawaii: Tricas & Boyle 2021; MARRS sites: Williams et al. 2025).

**Suggested app wording (Bora-Bora):**
> In published studies of these same Bora-Bora lagoon sites, sound between 2 and 7 kHz (part of a 2–10 kHz band) has been attributed mainly to invertebrates, especially snapping shrimp, whose impulsive clicks dominate at night. Sound between 50 and 800 Hz has been attributed mainly to fish. At the boat site, daytime sound is strongly affected by motorboat traffic (Minier et al. 2023, 2025).

### References (Society Islands)

1. Minier L, Rouch J, Sabbagh B, Bertucci F, Parmentier E, Lecchini D, Sèbe F, Mathevon N, Emonet R (2025). Visualization and quantification of coral reef soundscapes using CoralSoundExplorer software. *PLoS Computational Biology* 21(4):e1012050. doi:10.1371/journal.pcbi.1012050. Bora-Bora lagoon: tourist, undisturbed and boat sites. [full]
2. Rouch J, et al. (2024). Visualization and quantification of coral reef soundscapes using CoralSoundExplorer software [dataset]. Zenodo. doi:10.5281/zenodo.14577064. [record read; the description gives no source information]
3. Minier L, Raick X, Gairin E, Maueau T, Sturny V, Blin E, Parmentier E, Bertucci F, Lecchini D (2023). 'Habitat-associated soundscape' hypothesis tested on several coral reefs within a lagoon (Bora-Bora Island, French Polynesia). *Marine Biology* 170(5):61. doi:10.1007/s00227-023-04206-3. [full, PMC10108810]
4. Minier L, Bertucci F, Raick X, Gairin E, Bischoff H, Waqalevu V, Maueau T, Sturny V, Blin E, Parmentier E, Lecchini D (2023b). Characterization of the different sound sources within the soundscape of coastline reef habitats (Bora Bora, French Polynesia). *Estuarine, Coastal and Shelf Science* 294:108551. doi:10.1016/j.ecss.2023.108551. [abstract only, via the VLIZ record]
5. Bertucci F, Parmentier E, Lecellier G, Hawkins AD, Lecchini D (2016). Acoustic indices provide information on the status of coral reefs: an example from Moorea Island in the South Pacific. *Scientific Reports* 6:33326. doi:10.1038/srep33326. [full, PMC5024098]
6. Bertucci F, Parmentier E, Berten L, Brooker RM, Lecchini D (2015). Temporal and spatial comparisons of underwater sound signatures of different reef habitats in Moorea Island, French Polynesia. *PLoS ONE* 10(9):e0135733. doi:10.1371/journal.pone.0135733. [full, PMC4564141]
7. Raick X, Di Iorio L, Gervaise C, Lossent J, Lecchini D, Parmentier É (2021). From the reef to the ocean: revealing the acoustic range of the biophony of a coral reef (Moorea Island, French Polynesia). *Journal of Marine Science and Engineering* 9(4):420. doi:10.3390/jmse9040420. [full]
8. Bertucci F, Maratrat K, Berthe C, Besson M, Guerra AS, Raick X, Lerouvreur F, Lecchini D, Parmentier E (2020). Local sonic activity reveals potential partitioning in a coral reef fish community. *Oecologia* 193:125–134. doi:10.1007/s00442-020-04647-3. Tiahura MPA, Moorea. [full, author postprint, ORBi]
9. Raick X, Di Iorio L, Lecchini D, Gervaise C, Hédouin L, Under The Pole Consortium, Pérez-Rosales G, Rouzé H, Bertucci F, Parmentier É (2023). Fish sounds of photic and mesophotic coral reefs: variation with depth and type of island. *Coral Reefs* 42(2):285–297. doi:10.1007/s00338-022-02343-7. [full, author postprint, ORBi]
10. Raick X, Collet P, Under The Pole Consortium, Lecchini D, Bertucci F, Parmentier E (2023). Diel cycle of two recurrent fish sounds from mesophotic coral reefs. *Scientia Marina* 87(4):e078. doi:10.3989/scimar.05395.078. 60 and 120 m, including Bora-Bora and Moorea. [full; used only as context because it is deep reef]
11. Parmentier E, Bertucci F, Bolgan M, Lecchini D (2021). How many fish could be vocal? An estimation from a coral reef (Moorea Island). *Belgian Journal of Zoology* 151:1–29. doi:10.26496/bjz.2021.82. [full]
12. Banse M, Hanssen N, Sabbe J, Lecchini D, Donaldson TJ, Iwankow G, Lagant A, Parmentier E (2024). Same calls, different meanings: acoustic communication of Holocentridae. *PLoS ONE* 19(11):e0312191. doi:10.1371/journal.pone.0312191. [full text except the tables]
13. Lecchini D, Bertucci F, Gache C, Khalife A, Besson M, Roux N, Berthe C, Singh S, Parmentier E, Nugues MM, Brooker RM, Dixson DL, Hédouin L (2018). Boat noise prevents soundscape-based habitat selection by coral planulae. *Scientific Reports* 8:9283. doi:10.1038/s41598-018-27674-w. Opunohu Bay, Moorea. [full, PMC6006332]
14. Gannier A (2004). The large-scale distribution of humpback whales (*Megaptera novaeangliae*) wintering in French Polynesia during 1997–2002. *Aquatic Mammals* 30(2):227–236. doi:10.1578/AM.30.2.2004.227. [full]
15. Garland EC, Goldizen AW, Lilley MS, Rekdahl ML, Garrigue C, Constantine R, Hauser ND, Poole MM, Robbins J, Noad MJ (2015). Population structure of humpback whales in the western and central South Pacific Ocean as determined by vocal exchange among populations. *Conservation Biology* 29(4):1198–1207. doi:10.1111/cobi.12492. [full, author manuscript]
16. Mednis A (1991). See GBR reference 14 (humpback song frequency, east Australia).
17. Ma BB, Nystuen JA, Lien R-C (2005). See GBR reference 18 (rain and wind noise, tropical Pacific open ocean).
18. Tricas TC, Boyle KS (2021). See GBR reference 17 (parrotfish bite sounds, Hawaii).

---

## Reported sound sources on Atlantic/Caribbean coral reefs: Mexican Caribbean and Florida Keys

Prepared 2026-12-18 for ReefRadar. This is a summary of what published studies say about each region. It does not identify the species in any ReefRadar recording.

## How to read the tables

**App bands:** Low = 50–800 Hz; Gap = 0.8–2 kHz; High = 2–7 kHz; Above = over 7 kHz. ReefRadar recordings stop at 8 kHz, so anything over 8 kHz cannot be heard in the app.

**Evidence types:**
- **(a) Attributed with evidence.** The sound was tied to its source by video, by a hand-held or array recording of a known animal, by tank or in-situ recording of captured animals, or (for non-biological sources) by direct measurement at the site during the event.
- **(b) Inferred or assumed.** The authors assigned a band to a group from earlier literature, matched a sound to a published description, labelled it "putative" or "likely", or wrote "we think".
- **(c) General textbook claim.** The paper cites a general frequency range without its own evidence.

**Reading status:** Every source below was opened and read: the full text where the table says so, otherwise the abstract or the publisher or data page. Items marked "abstract only" were not read in full. Nothing here comes only from a search snippet. Where a snippet added a detail I could not confirm, it is marked "snippet only, not read" and is not used as a source.

---

## 1. Caribbean coast of Mexico (Mexican Caribbean / Mesoamerican Reef, Quintana Roo)

**Where the app's MARRS recordings come from.** Williams et al. (2025) analyse the MARRS (Mars Assisted Reef Restoration System) soundscape dataset. They write that the Mexico project lies in Parque Nacional Arrecifes de Xcalak in southern Quintana Roo, run by Oceanus A.C. with the Xcalak Local Restoration Group. They used seven sites (D1–D2 degraded, H1–H3 healthy, R2 mid-stage restored, N1 early-stage restored), 1.2–4 m deep at low tide. Recordings were made with HydroMoth recorders at 16 kHz, so they reach 8 kHz. This is very probably the same dataset the app uses. The paper is a **bioRxiv preprint and has not been peer-reviewed**, and I found no journal version as of Dec 2026.

Peer-reviewed soundscape work from the Mexican Caribbean is **scarce**. I found three studies:
- Spence 2017, northern Quintana Roo, which I could read only in abstract.
- Chapuis et al. 2025, which includes Xcalak recordings.
- Salgado Cruz et al. 2025, on the Nassau grouper spawning site at Xcalak.

I filled the gaps with nearby Caribbean studies: the US Virgin Islands (St. John) for snapping shrimp, fish bands, lobsters and boats, and Belize and Puerto Rico for Nassau grouper.

| Source | Sound type | Frequency range as reported | App band | Evidence | Citation |
|---|---|---|---|---|---|
| Snapping shrimp (Alpheidae), at the MARRS Xcalak sites | "Snap": a short snap across the full recorded band. Only close, high-intensity snaps were counted. | 0–8000 Hz (the full band of a 16 kHz recording) | Spans all bands; most audible in High | (b) Authors' sonotype label, detected by a trained classifier. No shrimp were collected or filmed. | Williams et al. 2025 (preprint), Xcalak |
| Snapping shrimp, Mexico result | Snap counts were **1669% higher on healthy than degraded** Xcalak reefs (p = 0.0022). This was the only significant difference in the Mexico project. | as above | High | (b) | Williams et al. 2025 (preprint) |
| Snapping shrimp, northern Mexican Caribbean | "Dominant, broadband crackling" in long-term recordings at 5–15 m depth | Range not given | High (inferred) | (b) Descriptive | Spence & Ballora 2021 (conference paper) |
| Snapping shrimp, nearby (US Virgin Islands) | Snap rate peaked at **dawn and dusk** and was higher by day than by night. It also followed the lunar cycle and tracked water temperature and light. | 2–20 kHz analysis band. The authors state that snaps "typically" peak at 2–20 kHz, citing Au & Banks 1998. | High and Above | (a) for the pattern, from snap detection in recordings. (c) for the typical peak range. | Lillis & Mooney 2018, Tektite and Yawzi reefs, St. John, USVI |
| Snapping shrimp, nearby (USVI) | With no boats present, the frequency with the most energy was about 5 kHz, attributed to snapping shrimp. | Peak ca. 5 kHz | High | (b) | Kaplan & Mooney 2015, St. John, USVI |
| Parrotfish (Scaridae) grazing | "Scrape": a percussive scraping or crunching sound when excavating grazers bite hard substrate. It was the most-detected sonotype in Mexico (15,241 detections) and did not differ between healthy, degraded and restored sites. | 0–8000 Hz (broadband) | Spans all bands | (b) Labelled as "indicative of parrotfish grazing" from the literature. No video. | Williams et al. 2025 (preprint), Xcalak |
| Unidentified fish, "Pulse knock" | A series of three or more short, rapid pulses (11,608 detections in Mexico) | 150–750 Hz | Low | (b) Counted as "putative fish" sounds | Williams et al. 2025 (preprint), Xcalak |
| Unidentified fish, "Pop" | A short pulse, fewer than three pops in 0.5 s (7,241 detections) | 100–900 Hz | Low (edge of Gap) | (b) | Williams et al. 2025 (preprint), Xcalak |
| Unidentified fish, "Laugh" | A short tonal sound repeated four or five times, each slightly quieter (3,022 detections) | 100–800 Hz | Low | (b) | Williams et al. 2025 (preprint), Xcalak |
| Unidentified fish, "Oink" | Rapid pulses of short harmonic sweeps (730 detections) | 50–1000 Hz | Low (edge of Gap) | (b) | Williams et al. 2025 (preprint), Xcalak |
| Unidentified fish calls at Xcalak | Short calls with a mean duration of 0.090 s. The authors make no taxonomic assignment and say the calls may resemble knocks, croaks, grunts or scrapes. | Dominant frequency: mean 593 Hz, median 230 Hz (n = 9,188). The detector only searched 100–3000 Hz. | Low | (b) | Chapuis et al. 2025, Xcalak, 2–5 m, June 2023 |
| Nocturnal pulsed fish sounds, northern MAR | Pulsed sounds were "a major contributor to the nighttime soundscape". Fish sounds were more frequent, persistent and diverse at night than by day. | 50–1000 Hz | Low (into Gap) | (b) Not identified to species | Spence 2017 (**abstract only**), one site off northern Quintana Roo. The author's 2021 paper places the site near Punta Nizuc (Cancún). |
| Fish, general: "low pulsed grunts" | Descriptive only | Range not given | Low (inferred) | (b) | Spence & Ballora 2021 (conference paper), northern Mexican Caribbean |
| Nassau grouper (*Epinephelus striatus*), Xcalak | Courtship-related sound (SRRB) at a spawning aggregation. It occurred January–March, 9–12 days after the full moon, **28–60 min before sunset**. | 51–206 Hz. The mean maximum frequency (99 ± 34 Hz) and duration (1.6 ± 0.3 s) given match Schärer et al. 2012's tonal-sound values exactly, so they may be reference values rather than new measurements. | Low | (b) Calls matched to published descriptions by a deep-learning detector. Divers confirmed the aggregation and courtship visually, but no video was linked to the calls. | Salgado Cruz et al. 2025, El Blanquizal, Parque Nacional Arrecifes de Xcalak, about 30 m deep (a deep spawning site, not a shallow reef flat) |
| Nassau grouper, nearby (Belize and Puerto Rico) | (1) A pulse train linked to alarm behaviour. (2) A tonal sound linked to courtship. Calling peaked 7–8 days after the full moon, 20:00–21:00 local time (USVI). | Pulse train peak 77.4 ± 30.3 Hz. Tonal peak 99.0 ± 33.6 Hz, lasting 0.9–2.3 s. | Low | (a) Passive acoustics with video | Schärer et al. 2012: Belize (Feb 2011), Puerto Rico (Feb 2012), Grammanik Bank USVI |
| Caribbean spiny lobster (*Panulirus argus*), Mexican Caribbean | "Scratchy pulses" | Range not given | (see next row) | (b) Descriptive | Spence & Ballora 2021 (conference paper) |
| Caribbean spiny lobster, nearby (USVI) | Antennal rasp: a train of broadband pulses | In situ peak frequency 0.33 ± 0.09 kHz (range 0.15–0.71 kHz). Dominant frequency 190 Hz at 1 m and 60 m. In tanks the peak is distorted to 3.3 ± 1.6 kHz. | Low (in the field) | (a) Known animals recorded in situ and in tanks | Jézéquel et al. 2022; Jézéquel, Aoki & Mooney 2023; Great Lameshur Bay, St. John, about 3.3 m |
| Fish band, nearby (USVI) | Low-frequency SPL peaked at dawn and after dusk on the reef with the most coral cover. The 500 Hz octave was raised at dusk and dawn. | 100–1000 Hz "fish band", chosen from published ranges (Tricas & Boyle 2014) | Low (into Gap) | (c) for the band. The diel pattern was measured. | Kaplan et al. 2015, Tektite, Yawzi and Ram Head, USVI National Park (St. John) |
| Fish calls, nearby (USVI), checked by people | Call rates peaked at dawn and dusk. Common call types were the double pulse and multipulse (about 0.2–1 kHz), the rapid pulse (about 0.1–0.5 kHz) and the low-frequency burst pulse (about 0–0.5 kHz). A triple-pulse chorus at 300–1200 Hz came from an unknown source. | 50–1200 Hz analysis band | Low (into Gap) | (b) Fish sounds were labelled by hand, but species are unknown. | Ferguson et al. 2022, Tektite Reef, St. John |
| Boats, Mexican Caribbean | "Loud drones from boat motors" | Range not given | Low (inferred) | (b) Descriptive | Spence & Ballora 2021 (conference paper) |
| Boats, nearby (USVI) | Boat noise was in 6–12% of samples, mostly by day, with few boats 00:00–04:00. It raised the 100–1000 Hz level by more than 7 dB. Boats were most common at reefs with high coral cover and fish density. | Peak frequency typically 100–500 Hz with boats present (about 5 kHz without) | Low | (a) Boat events identified in recordings | Kaplan & Mooney 2015; Dinh et al. 2018 (abstract only), USVI National Park |
| Wind, waves, rain, hurricanes, dolphins | No Mexican Caribbean reef study reporting these was found | — | — | — | Gap |

### Confidence and gaps (Mexico)

**Confidence is moderate for the site itself and low for species.** The one study of the app's own sites, Williams et al. 2025 at Xcalak, is a non-peer-reviewed preprint, and it describes sounds by sonotype rather than species.

- Only two sonotypes are linked to animal groups: "Snap" (snapping shrimp) and "Scrape" (parrotfish grazing). Both links are inferred, not shown with video.
- All the low-frequency fish sonotypes (Pulse knock, Pop, Laugh, Oink) are unidentified fish.
- Chapuis et al. 2025 confirm that fish calls at Xcalak are mostly short and low-frequency, with a median dominant frequency of about 230 Hz. They also make no species assignment.
- Nassau grouper is the only fish species with published sound work in the Mexican Caribbean, and that work is from a 30 m spawning site, not the shallow restoration plots.
- Spence 2017 could be read only in abstract, because the publisher blocked access.

I found no Mexico-specific work on wind, waves, hurricanes, dolphins, damselfish, toadfish or urchins. Lobster, boat and the general fish-band patterns come from St. John, USVI, which shares the Tropical West Atlantic fauna but is a different place.

**Suggested app wording for the High band at Mexico sites:** "In published studies of reefs in this region, sound between 2 and 7 kHz has been attributed mainly to snapping shrimp (Alpheidae)." Cite Williams et al. 2025 (preprint, Xcalak) together with Lillis & Mooney 2018 (USVI).

**Suggested wording for the Low band:** "mostly unidentified fish pulses and knocks (about 100–900 Hz), with parrotfish grazing scrapes spanning all bands."

---

## 2. Florida Keys, USA (Eastern Sambo, Western Dry Rocks, SanctSound FK01–FK04)

**Site notes.**
- Simmons et al. (2021) is the paper behind the Dryad Hurricane Irma dataset (doi:10.5061/dryad.5tb2rbp38). I confirmed the authors are Kayelyn R. Simmons, David B. Eggleston and DelWayne R. Bohnenstiehl.
  - **Western Dry Rocks:** 24.445°N, 81.926°W, mean depth 6 m.
  - **Eastern Sambo:** 24.491°N, 81.664°W, mean depth 5 m.
  - Recorders were SoundTrap ST300s at 48 kHz.
- NOAA SanctSound sites are:
  - FK01: Western Dry Rocks
  - FK02: Eastern Sambo
  - FK03: 9 Ft. Stake / Eyeglass Bar
  - FK04: Sombrero Reef

  So FK01 and FK02 are the same reefs as the Irma study.

| Source | Sound type | Frequency range as reported | App band | Evidence | Citation |
|---|---|---|---|---|---|
| Snapping shrimp (Alpheidae), at ESB and WDR | High-frequency snapping. SPL rose slightly at **crepuscular** times, and snapping persisted before and after Irma. | Band H = **7–20 kHz**, chosen as "representative of" Alpheidae | Above (only 7–8 kHz is audible in the app). Snap energy also extends lower; see the rows below. | (b) Band assigned from literature | Simmons et al. 2021, ESB and WDR |
| Snapping shrimp, upper Keys reefs | Clear **dawn and dusk peaks** in the high band, varying with day length through the seasons | 2000–10,000 Hz band, which the authors say is "typically dominated by snapping shrimp *Alpheus* spp. and odontocete activity" | High (and Above) | (b)/(c) Band assignment cited to Hildebrand 2009. The pattern was measured. | Staaterman et al. 2014, Sand Island and Pickles reefs, upper Florida Keys |
| Snapping shrimp, Florida Keys near-shore | The most prominent sound: pulsed pops and clicks. More snaps in healthy and restored sponge hard-bottom and mangroves than in degraded hard-bottom or seagrass, especially at **dusk**. | Pops about 2–5 kHz. All spectra peaked broadly around 2–3 kHz, "likely due to Alphaeid shrimp". | High | (a)/(b) Individual snaps were counted. Shrimp were not collected. | Butler, Stanley & Butler 2016, Florida Bay and near-shore Keys (hard-bottom, mangrove, seagrass; not offshore reef) |
| Snapping shrimp, at SanctSound sites | "Crackle" in nearly all recordings. Snapping peaks in spring, and comparison with 2016 recordings "suggests a decrease in recent years". | Range not given | High (inferred) | (b) Agency article | Hatch 2021a, 2021b (NOAA ONMS), FKNMS SanctSound sites |
| Groupers, squirrelfish and damselfish (Serranidae, Holocentridae, Pomacentridae) | Fish growls and chirps. Daytime SPL was higher than night-time, both before and after Irma. | Band L1 = **50–300 Hz** | Low | (b) Band assigned from literature. Example "Serranid growl" spectrograms are not tied to species. | Simmons et al. 2021, ESB and WDR |
| Grunts, snappers, parrotfish and drums (Haemulidae, Lutjanidae, Scaridae, Sciaenidae) | Haemulid "grunts" and aggregated "knocks". Day was louder than night before the storm, and the pattern weakened at ESB after it. | Band L2 = **1.2–1.8 kHz**. Grunts above 1000 Hz, knocks 1200–2500 Hz. Before the storm there were also small spectral peaks at 600–900 Hz and 1600–1900 Hz. | **Gap** (partly High) | (b) Band assigned from literature | Simmons et al. 2021, ESB and WDR |
| Red grouper (*Epinephelus morio*) | 1–4 broadband pulses plus a 0.5–2 s growl, sometimes followed by a pulse train. Heard day and night, but mostly between sunrise and sunset, rising in late afternoon. Linked to courtship and spawning. | Peak 180 Hz; most energy 50–310 Hz | Low | (a) Video plus acoustics | Nelson et al. 2011, **West Florida Shelf** (Gulf of Mexico, 57–90 m), not the Keys reef tract |
| Red grouper, at a FKNMS SanctSound site | Per-minute counts of red grouper calls, May–Aug 2019 | Range not given on the data page | Low (from Nelson et al.) | (b) Analysts manually reviewed spectrograms for known call shapes | NOAA NCEI SanctSound red grouper dataset (doi:10.25921/da23-w810). The page title says FK01_01 but the description says FK04_02. |
| Red grouper, black grouper (*Mycteroperca bonaci*) and red hind (*E. guttatus*) | Calls year-round, but more in the **evening (16:00–00:00)** during the winter–spring spawning season | **Below 200 Hz** | Low | (b) Matched to published descriptions. Black grouper is (a); see next row. | Locascio & Burton 2016, Riley's Hump, Tortugas South Ecological Reserve, FKNMS, about 30 m |
| Black grouper | A long frequency-modulated tonal call, 5.2 ± 1.2 s, in two variants. Courtship calls peak between the last-quarter and new moons in the evening. | Tone modulated between **60–120 Hz**. The Sanchez et al. 2017 detection band was 75–100 Hz. | Low | (a) Video with the call (Locascio & Burton) | Locascio & Burton 2016; Sanchez et al. 2017 (Riley's Hump, Florida, and Puerto Rico) |
| Longspine squirrelfish (*Holocentrus rufus*) | Pulsed agonistic call with a **crepuscular** pattern, slightly stronger in the evening. Heard from early spring to early fall, with no lunar pattern. | **300–400 Hz** | Low | (a) Hand-held video and hydrophone, plus match with Winn et al. 1964 | Locascio & Burton 2016, Riley's Hump |
| Bicolor damselfish (*Stegastes partitus*) | Pulsed courtship "chirp". The strongest SPL was at night, about 25 dB over the daytime background. Heard late March to mid July, from the full moon to about the next first quarter. | **500–800 Hz**, with a little energy outside it | Low | (a) Remote audio-video systems, plus match with Myrberg 1972 | Locascio & Burton 2016, Riley's Hump |
| Snappers (e.g. mutton snapper, *Lutjanus analis*) | The authors recorded spawning schools on video and **did not** record any accompanying call. They state there is "yet no published evidence of sound production by snappers". | — | — | Negative result | Locascio & Burton 2016. This conflicts with Simmons et al.'s literature-based assignment of Lutjanidae to L2. |
| Unidentified fish: "growls" and "thumps" | The most common sounds at Sand Island. They often occurred together and were most common around the quarter and new moons. | Growl: dominant 25–50 Hz (range 25–350 Hz). Thump: dominant 75–95 Hz (range 25–1600 Hz). | Low (thumps reach the Gap) | (b) "Not unreasonable to assume" these are fishes | Staaterman et al. 2014, Sand Island Reef |
| Grunts and damselfish, general | A variety of fish sounds at Pickles, mostly **at night** | 200–1600 Hz, citing Lobel et al. 2010 | Low and Gap | (c) | Staaterman et al. 2014, Pickles Reef |
| Gulf toadfish (*Opsanus beta*) | Tonal "boatwhistle" call, most common in mangroves at **dusk** around the full moon | Fundamental about 300 Hz, with harmonics at about 600, 900 and 1200 Hz | Low (harmonics into the Gap) | (b) "Most likely" or "likely" toadfish, by matching Thorson & Fine 2002 | Butler et al. 2016, near-shore Keys and Florida Bay (mangrove), not offshore reef |
| Atlantic midshipman (*Porichthys plectrodon*), suspected | Harmonic "hums" **at night in spring** at some sanctuary sites | Range not given | Probably Low (not stated) | (b) "We think they are male Atlantic midshipman" | Hatch 2021a (NOAA ONMS), FKNMS SanctSound |
| Unidentified fish choruses | Short bursts of knocking that start around and after **dusk** and repeat through the night. Higher-frequency pulse trains continue all night in spring. | Range not given; described only as "higher frequency" | Unknown | (b) | Hatch 2021a (NOAA ONMS), FKNMS SanctSound |
| Bottlenose and Atlantic spotted dolphins | Whistles, picked up by an automatic detector at FK02 and FK03 | Detector band **4–18 kHz**, chosen "to encompass" both species | High and Above | (a) for whistle presence (detector). (b) for the species. | NOAA NCEI SanctSound dolphin dataset FK03_04 (doi:10.25921/r12j-2r62). Hatch 2021a also mentions clicks and buzzes. |
| Caribbean spiny lobster (*Panulirus argus*) | Antennal rasp | In situ peak 0.33 ± 0.09 kHz; dominant 190 Hz (USVI) | Low | (a) Nearby study (USVI). No Keys-specific study was found. | Jézéquel et al. 2022, 2023 (St. John, USVI) |
| Vessels (recreational boats) | Low-frequency propeller noise. Louder near mooring-buoy fields and in summer, matching satellite counts of boats. | "Low frequency", no number given. In USVI, peak 100–500 Hz with boats present. | Low | (a) Measured at SanctSound sites (agency article). The frequency range is from the USVI study. | Hatch 2021a; Kaplan & Mooney 2015 (USVI) |
| Hurricane Irma | Broadband storm noise that masked biological sound. Median spectral power rose **40–50 dB in about 10–100 Hz**, with narrow peaks from hundreds to thousands of Hz. The narrow peaks may come from bubbles, which the authors offer as a hypothesis. | About 10–100 Hz (main), plus narrow peaks at 100s–1000s Hz | Mostly below and in Low; peaks span into the Gap and High | (a) Measured during the event. (b) for the mechanism. | Simmons et al. 2021, ESB and WDR, 9–10 Sept 2017 |
| Wind | Wind affected the low band but did not explain all of its lunar variation, so fish growls also follow the moon | "Wind-dependent" spectrum 50–10,000 Hz with peaks at 100–1000 Hz (Wenz 1962) | Spans; strongest in Low | (c) for the spectrum. (a) for the wind effect, tested against NOAA buoy MLRF1. | Staaterman et al. 2014 |
| Fish bumping the hydrophone (artefact) | Short transients when animals touch the hydrophone. Excluded as noise. | — | — | (a) Recognised artefact | Simmons et al. 2021 |

### Confidence and gaps (Florida Keys)

**Confidence is good for broad band-to-group statements and patchy for species.**
- At Eastern Sambo and Western Dry Rocks, Simmons et al. 2021 assign bands to families **from earlier literature**: 50–300 Hz to groupers, squirrelfish and damselfish; 1.2–1.8 kHz to grunts, snappers, parrotfish and drums; 7–20 kHz to snapping shrimp. They did not identify any animal at these reefs.
- Species-level calls backed by video or hand-held recordings all come from **Riley's Hump** in the Dry Tortugas (Locascio & Burton 2016). That is part of FKNMS but a 30 m site about 100 km west of Key West: black grouper (60–120 Hz), longspine squirrelfish (300–400 Hz) and bicolor damselfish (500–800 Hz).
- Red grouper's spectrum (peak 180 Hz) comes from the West Florida Shelf. SanctSound did detect red grouper calls at a Keys site, but the dataset page is inconsistent about which site.
- SanctSound's midshipman and fish-chorus descriptions are NOAA web articles, not peer-reviewed, and give no frequencies.
- Toadfish (about 300 Hz) is from near-shore mangroves and hard-bottom, not the offshore reef.
- I found no Florida Keys-specific peer-reviewed study of boat-noise frequency, spiny lobster, parrotfish grazing or urchin sounds. USVI values are used for lobster and boats.

**Two conflicts in the sources:**
1. Simmons et al. put snapping shrimp at 7–20 kHz, but other Keys and Caribbean work puts most snap energy at about 2–5 kHz (Butler et al. 2016; Kaplan & Mooney 2015) or uses 2–10 or 2–20 kHz bands. The app's High band (2–7 kHz) is well supported for shrimp.
2. Locascio & Burton found no evidence that snappers make sounds, so "snapper calls" should not be presented as established.

**Suggested app wording for the High band:** "In published studies of Florida Keys reefs, sound between 2 and 7 kHz has been attributed mainly to snapping shrimp (Alpheidae)." Cite Staaterman et al. 2014, Butler et al. 2016 and Simmons et al. 2021, and note that Simmons used 7–20 kHz.

**Suggested wording for the Low band:** "Mostly fish calls, including groupers (red and black grouper, below 200 Hz), squirrelfish (300–400 Hz) and damselfish (500–800 Hz), plus boat noise and, during storms, wind and wave noise." Cite Locascio & Burton 2016, Simmons et al. 2021 and Staaterman et al. 2014.

---

## Reference list (all opened and read; reading depth noted)

### Mexican Caribbean and nearby Caribbean

- Chapuis L, Lin T-H, Williams B, Lamont TAC, Karkarey R, Nava-Martínez GG, Naseem AMR, Radford AN, Simpson SD (2025). A universal symphony: coral reef fish calls exhibit consistent acoustic characteristics across different bioregions. *Frontiers in Remote Sensing* 6. https://doi.org/10.3389/frsen.2025.1522641
  - Place: six reef areas, including Xcalak, Mexico (2–5 m, June 2023).
  - Read: full text (publisher HTML).
- Dinh JP, Suca JJ, Lillis A, Apprill A, Llopiz JK, Mooney TA (2018). Multiscale spatio-temporal patterns of boat noise on U.S. Virgin Island coral reefs. *Marine Pollution Bulletin* 136: 282–290. https://doi.org/10.1016/j.marpolbul.2018.09.009
  - Place: nine reefs and one sand site, USVI marine protected area.
  - Read: **abstract only** (AGRIS record).
- Ferguson SR, Jensen FH, Hyer MD, Noble A, Apprill A, Mooney TA (2022). Ground-truthing daily and lunar patterns of coral reef fish call rates on a US Virgin Island reef. *Aquatic Biology* 31: 77–87. https://doi.org/10.3354/ab00755
  - Place: Tektite Reef, St. John, USVI.
  - Read: full text.
- Jézéquel Y, Bonnel J, Aoki N, Mooney TA (2022). Tank acoustics substantially distort broadband sounds produced by marine crustaceans. *Journal of the Acoustical Society of America* 152: 3747–3755. https://doi.org/10.1121/10.0016613
  - Place: Great Lameshur Bay, St. John, USVI.
  - Read: full text (NSF PAR copy).
- Jézéquel Y, Aoki N, Mooney TA (2023). Acoustic properties and shallow water propagation distances of Caribbean spiny lobster sounds (*Panulirus argus*). *Journal of the Acoustical Society of America* 153: 529–537. https://doi.org/10.1121/10.0016898
  - Place: Great Lameshur Bay, St. John, USVI, 3.3 m.
  - Read: full text (NSF PAR copy).
- Kaplan MB, Mooney TA (2015). Ambient noise and temporal patterns of boat activity in the US Virgin Islands National Park. *Marine Pollution Bulletin* 98: 221–228. https://doi.org/10.1016/j.marpolbul.2015.06.047
  - Place: Tektite, Yawzi and Ram Head reefs, St. John, USVI.
  - Read: full text (WHOI author copy).
- Kaplan MB, Mooney TA, Partan J, Solow AR (2015). Coral reef species assemblages are associated with ambient soundscapes. *Marine Ecology Progress Series* 533: 93–107. https://doi.org/10.3354/meps11382
  - Place: Tektite, Yawzi Point and Ram Head, US Virgin Islands National Park (St. John).
  - Read: full text (WHOI author copy).
- Lillis A, Mooney TA (2018). Snapping shrimp sound production patterns on Caribbean coral reefs: relationships with celestial cycles and environmental variables. *Coral Reefs* 37(2): 597–607. https://doi.org/10.1007/s00338-018-1684-z
  - Place: Tektite (12 m) and Yawzi (10 m) reefs, St. John, USVI.
  - Read: full text (WHOI author copy).
- Salgado Cruz L, Reyes Mendoza OF, Camacho-Cruz KA, Caamal Madrigal JA, Valdez Iuit JO, Pérez-Quiñonez CI, Arceo-Carranza D (2025). The Nassau grouper *Epinephelus striatus* (Bloch, 1792): Monitoring of the spawning aggregation site 'El Blanquizal', southern Mexican Caribbean. *Journal of Fish Biology* 107(1): 116–129. https://doi.org/10.1111/jfb.70005 (PMC12327182)
  - Place: El Blanquizal, Parque Nacional Arrecifes de Xcalak, Quintana Roo, about 30 m.
  - Read: abstract (PubMed) and full text (PMC, through a fetch summary).
- Schärer MT, Rowell TJ, Nemeth MI, Appeldoorn RS (2012). Sound production associated with reproductive behavior of Nassau grouper *Epinephelus striatus* at spawning aggregations. *Endangered Species Research* 19: 29–38. https://doi.org/10.3354/esr00457
  - Place: spawning aggregations in Belize and Puerto Rico; long-term recordings at Grammanik Bank, USVI.
  - Read: **abstract only**.
- Spence HR (2017). Passive acoustic monitoring of nocturnal fish sounds in Quintana Roo, Mexico. *Bulletin of Marine Science* 93(2): 641–652. https://doi.org/10.5343/bms.2016.1041
  - Place: one site in the northern Mesoamerican Reef off Quintana Roo.
  - Read: **abstract only**. The publisher page was blocked.
- Spence HR, Ballora M (2021). Layers of meaning: the ocean's natural acoustics and the music of its datasets. *Proceedings of the 26th International Conference on Auditory Display (ICAD 2021)*, virtual. https://icad2021.icad.org/wp-content/uploads/2021/06/ICAD_2021_17.pdf
  - Place: sites along the northern Mexican Caribbean at 5–15 m, one near Punta Nizuc.
  - Read: full text.
  - This is a conference paper on sonification, not a soundscape study, so it is used only for its descriptive list of sources.
- Williams B, Mars Coral Restoration Project Monitoring Team, Naseem A, Nava G, Roberts A, Nicholson F, du Luart A, Erasmus D, Stoole O, Whittick A, Gibb R, Razak TB, Lamont TAC, Simpson SD, Curnick DJ, Jones KE (2025). Evidence of ecosystem process recovery across a large-scale coral reef restoration programme using AI accelerated soundscape analysis. *bioRxiv* preprint, **not peer-reviewed**. https://doi.org/10.1101/2025.09.24.678197
  - Dataset: https://doi.org/10.5522/04/29958062.v2
  - Place: 45 MARRS sites; the Mexico sites are in Parque Nacional Arrecifes de Xcalak, 1.2–4 m.
  - Read: full text, including supplementary Tables S1 and S2.

### Florida Keys and Florida

- Butler J, Stanley JA, Butler MJ IV (2016). Underwater soundscapes in near-shore tropical habitats and the effects of environmental degradation and habitat restoration. *Journal of Experimental Marine Biology and Ecology* 479: 89–96. https://doi.org/10.1016/j.jembe.2016.03.006
  - Place: Florida Bay and near-shore Florida Keys (sponge hard-bottom, mangrove, seagrass).
  - Read: full text (NOAA IR accepted manuscript, https://repository.library.noaa.gov/view/noaa/49462).
- Hatch L (2021a, July). Hum, crackle, knock: monitoring reef habitats in Florida Keys National Marine Sanctuary. NOAA Office of National Marine Sanctuaries. https://sanctuaries.noaa.gov/news/jun21/monitoring-reefs-florida-keys.html
  - Place: SanctSound FK01–FK04.
  - Read: full page.
  - Agency article, not peer-reviewed.
- Hatch L (2021b, December). Oh snap! What tiny shrimp can tell us about habitat health. NOAA Office of National Marine Sanctuaries. https://sanctuaries.noaa.gov/news/dec21/oh-snap.html
  - Place: FKNMS among other sanctuaries.
  - Read: full page.
  - Agency article.
- Locascio JV, Burton ML (2016). A passive acoustic survey of fish sound production at Riley's Hump within Tortugas South Ecological Reserve: implications regarding spawning and habitat use. *Fishery Bulletin* 114: 103–116. https://doi.org/10.7755/FB.114.1.9
  - The PDF prints the DOI as "10.7755FB.114.1.9" (missing slash).
  - PDF: https://spo.nmfs.noaa.gov/sites/default/files/locascio.pdf
  - Place: Riley's Hump, Tortugas South Ecological Reserve, FKNMS, about 30 m (one site at 60 m).
  - Read: full text.
- Nelson MD, Koenig CC, Coleman FC, Mann DA (2011). Sound production of red grouper *Epinephelus morio* on the West Florida Shelf. *Aquatic Biology* 12: 97–108. https://doi.org/10.3354/ab00325
  - Place: West Florida Shelf marine reserves, eastern Gulf of Mexico, 57–90 m.
  - Read: full text.
- NOAA NCEI / SanctSound (2023). Red grouper sound production recorded at SanctSound site FK01_01 (description says FK04_02), 21 May–23 Aug 2019. https://doi.org/10.25921/da23-w810
  - Landing page: https://catalog.data.gov/dataset/red-grouper-sound-production-recorded-at-sanctsound-site-fk01_01
  - Read: data page.
- NOAA NCEI / SanctSound (2023). Dolphin sound production recorded at SanctSound site FK03_04, 14 May–11 Jun 2020. https://doi.org/10.25921/r12j-2r62
  - Landing page: https://catalog.data.gov/dataset/dolphin-sound-production-recorded-at-sanctsound-site-fk03_04
  - Read: data page.
- Sanchez PJ, Appeldoorn RS, Schärer-Umpierre MT, Locascio JV (2017). Patterns of courtship acoustics and geophysical features at spawning sites of black grouper (*Mycteroperca bonaci*). *Fishery Bulletin* 115: 186–195. https://doi.org/10.7755/FB.115.2.5
  - Place: Riley's Hump (Florida); Mona Island and Bajo de Sico (Puerto Rico); 25–35 m.
  - Read: abstract and methods (full-text PDF).
- Simmons KR, Eggleston DB, Bohnenstiehl DR (2021). Hurricane impacts on a coral reef soundscape. *PLoS ONE* 16(2): e0244599. https://doi.org/10.1371/journal.pone.0244599
  - Correction: e0258456, not read.
  - Dataset: https://doi.org/10.5061/dryad.5tb2rbp38
  - Place: Western Dry Rocks (24.445°N, 81.926°W, 6 m) and Eastern Sambo (24.491°N, 81.664°W, 5 m), lower Florida Keys.
  - Read: full text (PMC7904201).
- Staaterman E, Paris CB, DeFerrari HA, Mann DA, Rice AN, D'Alessandro EK (2014). Celestial patterns in marine soundscapes. *Marine Ecology Progress Series* 508: 17–32. https://doi.org/10.3354/meps10911
  - Place: Sand Island Reef (25.0106°N, 80.2205°W) and Pickles Reef (24.5919°N, 80.2488°W), upper Florida Keys.
  - Read: full text.

### Looked at but not used as sources
- **Thorson & Fine (2002)**, JASA 111: 2302–2307, https://doi.org/10.1121/1.1466865. I read the abstract, which gives no frequency or site, and the full text was blocked. The toadfish frequency is therefore taken from Butler et al. 2016.
- **SanctSound "What did we hear?" page** (https://sanctsound.ioos.us/s_fknms.html). It only lists sound categories for FKNMS: Atlantic midshipman, black grouper, dolphins, fish chorus, red grouper, snapping shrimp, explosions, scuba bubbles, vessels, hurricanes, rain, and wind and waves. It gives no frequencies, so it confirms that these were recorded but gives no ranges.
