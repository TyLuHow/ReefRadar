---
quick_id: 261216-a7o
status: complete
verdict: fail
completed: 2026-12-17
---

# Quick task 261216-a7o: a model trained on all MARRS sites does not reliably tell healthy from degraded in a new country

**Verdict under the rule fixed in advance: fail.** Two of the four conditions were missed, and the rule allows no partial pass.

| Condition | Needed | Result | |
|---|---|---|---|
| Balanced accuracy | at least 0.65 | **0.584** | missed |
| 95% interval | entirely above 0.5 | 0.527 to 0.646 | met |
| p value, 2,000 shuffles | below 0.05 | **0.061** | missed |
| Countries above 0.5 | at least 4 of 5 | 4 | met |

Always giving one answer scores 0.5. The plan, rule and script were committed in `3d77eec` before any trial audio was embedded, and the script did not change. The evaluation was run once. Full numbers: `261216-a7o-results.json`.

**The Seychelles check was not run.** The plan allows it only after a pass, so those recordings stay unused for a later model.

## What the model did

2,976 one-minute clips from 16 healthy and 15 degraded sites, 96 per site, four from each hour of the day. Each country was tested with a model that had not heard it.

| Country left out | Balanced accuracy |
|---|---|
| Indonesia | 0.68 |
| Mexico | 0.65 |
| Australia | 0.53 |
| Maldives | 0.51 |
| Kenya | 0.49 |

- **It leans towards "healthy".** It got 77% of healthy clips right and 40% of degraded ones.
- **It fails by whole sites, not by odd clips.** Both degraded Kenyan sites were called healthy almost every time (0% and 1% right). Two of the three healthy Mexican sites were mostly called degraded (16% and 7% right). It was mostly right at 20 of 31 sites.
- **Time of day does not explain it.** Accuracy is between 0.51 and 0.67 at every hour.

## How to read this

There may be a weak signal: the score is above 0.5, and it just misses the p value condition. It is too weak and too uneven to put a label on someone's reef. The interval and the p value disagree slightly because the interval only redraws the test sites, while the shuffles repeat the whole training. The shuffles are the stricter check.

This tested one simple model on one set of embeddings with 31 sites. It does not show that reef condition cannot be heard.

## Described only, not part of the verdict

- **Taking away each country's average sound** gives 0.638 (Indonesia 0.77, Mexico 0.68, Australia 0.62, Maldives 0.49, Kenya 0.40). That is also below 0.65, and it needs recordings from several local sites, which one upload does not have.
- **The model now in service,** on the 27 sites it was not trained on, scores 0.374. This cannot be compared directly with 0.5, because it can also answer "restored early", which is always wrong here. It gave that answer for 845 of 2,976 clips.
- **Restored sites** were never scored. In South Sulawesi the six sites restored 32 to 53 months earlier were called healthy for 90% to 100% of clips. Two of the three restored under 3 months got 21% and 23%, and the third got 99%. The model leans towards "healthy" everywhere, so this is a question for later, not evidence of recovery.

## Recommendation (the owner decides)

Stop showing a health label for uploaded recordings. Keep what the project can back up: real recordings, the reference reefs that sound most alike, and the dataset authors' own labels with their source. Nothing in the app or the live service was changed.

**Owner's decision, 2026-12-17:** keep the health label for now. The trial result above is unchanged.

If the label is dropped, Phase 9 (results as search) already fits. Phase 12 (choose and retrain a model) would need new goals, because more clips from the same 45 sites will not add independent places.

Whatever is decided about the label, one problem found in the Seychelles pilot remains: the live service keeps sound up to 16 kHz, while the reference audio stops at 8 kHz. That can also change which reefs an upload is matched to.

## Checks and limits

- All 45 sites have 96 clips covering all 24 hours, with finite embeddings and no duplicate sites. Some clips at `ind_N3` and `mex_N1` are short; both are restored sites and not scored.
- Work was paused on 16 December and resumed on the 17th in a rebuilt Python environment. Two clips computed before the pause were recomputed and matched exactly.
- The scoring code was first tried on made-up data: it found a planted signal and rejected data without one.
- The dataset authors assigned the labels, and healthy and degraded sites within a country differ in more than condition. The time zone of the file names is unverified.
- The audio and embeddings are not committed. The script rebuilds them.
