"""
Tests for scripts/build_gallery_manifest.py (D-05/D-09, TRUTH-04).

Assumes `py -3.12 scripts/build_gallery_manifest.py` has already been run
(as in the plan's <verify> command), so data/audio-manifest.json already
carries a "gallery" section to assert against. The idempotency test below
also re-runs the generator itself.
"""

import copy
import json
import pathlib
import shutil
import sys

import pytest

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent.parent
REPO_ROOT = SCRIPTS_DIR.parent

sys.path.insert(0, str(SCRIPTS_DIR))
import build_gallery_manifest as bgm  # noqa: E402
import build_api_fixtures as baf  # noqa: E402
import build_audio_consumers as bac  # noqa: E402

MANIFEST_PATH = REPO_ROOT / "data" / "audio-manifest.json"

# Banned-claims list (TRUTH-04 / D-09): gallery descriptions state only site,
# dataset label and definition, date/time, and duration -- no biology,
# condition or disturbance claims beyond what the dataset's own term says.
BANNED_CLAIM_WORDS = [
    "bleach",
    "coral cover",
    "overfish",
    "chorus density",
    "grouper",
    "clownfish",
    "parrotfish",
    "damselfish",
    "snapping shrimp",
    "fish chorus",
    "species",
]


@pytest.fixture(scope="module")
def generated_manifest():
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        return json.load(f)


def test_gallery_section_present(generated_manifest):
    assert "gallery" in generated_manifest
    assert "samples" in generated_manifest["gallery"]
    assert "stories" in generated_manifest["gallery"]


def test_one_sample_per_excerpt(generated_manifest):
    # Phase 7: surface-flagged (ladder) excerpts are labelled but are never gallery samples.
    reference = [e for e in generated_manifest["excerpts"] if "surface" not in e]
    assert len(generated_manifest["gallery"]["samples"]) == len(reference)
    assert sorted(s["excerpt_id"] for s in generated_manifest["gallery"]["samples"]) == sorted(
        e["excerpt_id"] for e in reference
    )


def test_every_excerpt_gained_a_label_object(generated_manifest):
    for excerpt in generated_manifest["excerpts"]:
        label = excerpt["label"]
        for key in ("status", "label_original", "label_definition", "label_assigned_by", "label_source"):
            assert key in label


def test_aus_r1_category_is_restored_mid(generated_manifest):
    samples_by_site = {s["site_id"]: s for s in generated_manifest["gallery"]["samples"]}
    assert samples_by_site["aus_R1"]["category"] == "restored_mid"


def test_no_phl_site_in_gallery(generated_manifest):
    assert not any(s["site_id"].startswith("phl") for s in generated_manifest["gallery"]["samples"])


def test_exactly_three_stories(generated_manifest):
    assert len(generated_manifest["gallery"]["stories"]) == 3


def test_stories_reference_only_existing_sample_ids(generated_manifest):
    sample_ids = {s["id"] for s in generated_manifest["gallery"]["samples"]}
    for story in generated_manifest["gallery"]["stories"].values():
        for sid in story["sample_ids"]:
            assert sid in sample_ids


def test_category_matches_site_status_for_every_sample(generated_manifest):
    excerpt_labels_by_site = {e["site_id"]: e["label"] for e in generated_manifest["excerpts"]}
    for sample in generated_manifest["gallery"]["samples"]:
        assert sample["category"] == excerpt_labels_by_site[sample["site_id"]]["status"]


def test_frequency_highlights_always_empty(generated_manifest):
    assert all(s["frequency_highlights"] == [] for s in generated_manifest["gallery"]["samples"])


def test_descriptions_avoid_banned_claims(generated_manifest):
    for sample in generated_manifest["gallery"]["samples"]:
        desc_lower = sample["description"].lower()
        for banned in BANNED_CLAIM_WORDS:
            assert banned not in desc_lower, f"{sample['id']} description contains banned claim {banned!r}"


def test_descriptions_state_site_id_and_timezone_unverified(generated_manifest):
    for sample in generated_manifest["gallery"]["samples"]:
        desc = sample["description"]
        assert sample["site_id"] in desc
        assert "timezone unverified" in desc


def test_samples_have_attribution(generated_manifest):
    for sample in generated_manifest["gallery"]["samples"]:
        attribution = sample["attribution"]
        assert attribution["citation_id"]
        assert attribution["short"]
        assert attribution["licence"]


def test_regenerating_manifest_is_idempotent(generated_manifest, tmp_path):
    backup = tmp_path / "audio-manifest-before.json"
    shutil.copy(MANIFEST_PATH, backup)

    bgm.main()

    after = MANIFEST_PATH.read_bytes()
    before = backup.read_bytes()
    assert after == before


def test_build_api_fixtures_check_mode_passes():
    # D-22 (Task 3): scripts/build_api_fixtures.py --check must exit 0 once
    # both committed fixtures match a fresh render from the same overlay.
    baf.write_json(baf.SITES_FIXTURE_PATH, baf.render_sites_fixture())
    baf.write_json(baf.SAMPLES_FIXTURE_PATH, baf.render_samples_fixture())
    assert baf.check() == 0


# --- Phase 7: a surface-flagged ladder excerpt changes no reference surface ------


def _ladder_entry(manifest):
    base = next(e for e in manifest["excerpts"] if e["excerpt_id"] == "ind_D1_20220830_120000")
    entry = copy.deepcopy(base)
    entry.pop("label", None)
    entry.update(
        {
            "excerpt_id": "ind_D1_20220907_120000",
            "source_file": "ind_D1_20220907_120000.WAV",
            "recorded_at_recorder_clock": "2022-09-07T12:00:00",
            "surface": "ladder",
            "path": "dashboard-next/public/audio/ladder/ind_D1_20220907_120000.wav",
            "url_path": "/audio/ladder/ind_D1_20220907_120000.wav",
        }
    )
    return entry


def test_ladder_excerpt_is_labelled_but_never_a_gallery_sample_or_compare_location(generated_manifest):
    # The committed manifest now carries the real ladder entries (07-06), so start from its nine
    # reference excerpts and add one synthetic ladder entry to them.
    generated_manifest = copy.deepcopy(generated_manifest)
    generated_manifest["excerpts"] = [e for e in generated_manifest["excerpts"] if "surface" not in e]
    manifest = copy.deepcopy(generated_manifest)
    reference_ids = [e["excerpt_id"] for e in manifest["excerpts"]]
    reference_label = next(e for e in manifest["excerpts"] if e["excerpt_id"] == "ind_D1_20220830_120000")["label"]
    ladder = _ladder_entry(manifest)
    # Sorted by excerpt_id like the extraction script writes them: the ladder entry sorts after the
    # reference ind_D1 entry, so a last-wins per-site map would pick it.
    manifest["excerpts"].append(ladder)
    manifest["excerpts"].sort(key=lambda e: e["excerpt_id"])

    sites_by_id = {s["site_id"]: s for s in bgm.load_json(bgm.SITES_SNAPSHOT_PATH)["sites"]}
    gallery = bgm.build_gallery(
        manifest,
        sites_by_id,
        bgm.load_json(bgm.PROVENANCE_PATH),
        bgm.load_json(bgm.CITATIONS_PATH),
        bgm.load_json(bgm.GALLERY_STORIES_PATH),
    )

    # The ladder entry gained a label equal to the ind_D1 reference label.
    assert ladder["label"] == reference_label
    # Gallery samples and every story name only the nine reference excerpt ids.
    assert sorted(s["excerpt_id"] for s in gallery["samples"]) == sorted(reference_ids)
    assert "ind_D1_20220907_120000" not in {s["id"] for s in gallery["samples"]}
    for story in gallery["stories"].values():
        assert set(story["sample_ids"]) <= set(reference_ids)

    # The compare manifest still maps ind_D1 to the reference excerpt.
    compare = bac.build_compare_manifest(manifest, sites_by_id)
    ind = next(loc for loc in compare["locations"] if loc["id"] == "ind")
    assert ind["excerpts"]["degraded"]["excerpt_id"] == "ind_D1_20220830_120000"
    assert ind["files"]["degraded"] == "/audio/marrs/ind_D1_20220830_120000.wav"
    assert "ind_D1_20220907_120000" not in json.dumps(compare)

    # ATTRIBUTION.md names ladder/ and lists the file only when a ladder entry exists.
    citation = bgm.load_json(bgm.CITATIONS_PATH)["citations"][generated_manifest["dataset"]["citation_id"]]
    with_ladder = bac.build_attribution_md(manifest, citation)
    without_ladder = bac.build_attribution_md(generated_manifest, citation)
    assert "ladder/" in with_ladder
    assert "`ind_D1_20220907_120000.wav` -- site ind_D1" in with_ladder
    assert "ladder/" not in without_ladder
