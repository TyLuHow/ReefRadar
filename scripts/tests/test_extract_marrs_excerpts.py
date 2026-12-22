"""
Offline tests for scripts/extract_marrs_excerpts.py (Phase 7, plan 07-02, LISTEN-06).

Covers the same-minute ladder extraction: explicit target minute selection,
the listing-only mode, the excerpt-id keyed manifest merge and the ladder
entry shape. Nothing here touches the network: every `requests` entry point is
replaced with a function that raises, and the zip helpers are faked.
"""

import copy
import io
import json
import pathlib
import subprocess
import sys
import wave

import pytest

SCRIPTS_DIR = pathlib.Path(__file__).resolve().parent.parent
REPO_ROOT = SCRIPTS_DIR.parent

sys.path.insert(0, str(SCRIPTS_DIR))
import extract_marrs_excerpts as ex  # noqa: E402

MANIFEST_PATH = REPO_ROOT / "data" / "audio-manifest.json"
LADDER_SITES = ["ind_D1", "ind_N1", "ind_R1", "ind_H1"]
# ind_N1_20220907_120000 is already a committed reference excerpt, so the extraction only cuts these three.
NEW_RUNG_SITES = ["ind_D1", "ind_R1", "ind_H1"]
MINUTE = "20220907_120000"


@pytest.fixture(autouse=True)
def no_network(monkeypatch):
    def boom(*args, **kwargs):
        raise AssertionError("network access attempted in an offline test")

    monkeypatch.setattr(ex.requests, "get", boom)
    monkeypatch.setattr(ex.requests, "post", boom, raising=False)


def _wav_bytes(seconds=60, rate=16000):
    buf = io.BytesIO()
    with wave.open(buf, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(rate)
        # A deterministic non-silent ramp so sha256 and RMS are meaningful.
        samples = bytearray()
        for i in range(seconds * rate):
            v = (i % 200) - 100
            samples += int(v).to_bytes(2, "little", signed=True)
        wf.writeframes(bytes(samples))
    return buf.getvalue()


# --- select_by_minute -----------------------------------------------------------------


def test_select_by_minute_returns_the_exact_recorder_clock_file():
    names = ["ind_D1_20220907_114200.WAV", "ind_D1_20220907_120000.WAV", "ind_D1_20220907_150000.WAV"]
    assert ex.select_by_minute(names, MINUTE) == "ind_D1_20220907_120000.WAV"


def test_select_by_minute_extension_is_case_insensitive():
    assert ex.select_by_minute(["ind_D1_20220907_120000.wav"], MINUTE) == "ind_D1_20220907_120000.wav"


def test_select_by_minute_never_falls_back_to_the_nearest_file():
    names = ["ind_D1_20220907_115900.WAV", "ind_D1_20220907_120100.WAV", "ind_D1_20220908_120000.WAV"]
    assert ex.select_by_minute(names, MINUTE) is None
    assert ex.select_by_minute([], MINUTE) is None
    assert ex.select_by_minute(["notes.txt", "ind_D1_bad.WAV"], MINUTE) is None


# --- shared_noon_minutes --------------------------------------------------------------


def _listing(site, minutes):
    return [f"{site}_{m}.WAV" for m in minutes]


def test_shared_noon_minutes_is_the_sorted_intersection_inside_window_and_hour():
    listings = {
        "ind_D1": _listing("ind_D1", ["20220907_120000", "20220908_120000", "20220909_120000", "20220907_113000"]),
        "ind_N1": _listing("ind_N1", ["20220907_120000", "20220909_120000", "20220907_113000", "20220910_120500"]),
        "ind_R1": _listing("ind_R1", ["20220909_120000", "20220907_120000", "20220907_113000"]),
    }
    # 113000 is shared but is not in hour 12; 20220908 and 20220910 are not shared by all sites.
    assert ex.shared_noon_minutes(listings) == ["20220907_120000", "20220909_120000"]


def test_shared_noon_minutes_respects_the_date_window_inclusively():
    listings = {
        "a": _listing("a", ["20220905_120000", "20220906_120000", "20220913_120000", "20220914_120000"]),
        "b": _listing("b", ["20220905_120000", "20220906_120000", "20220913_120000", "20220914_120000"]),
    }
    assert ex.shared_noon_minutes(listings) == ["20220906_120000", "20220913_120000"]
    assert ex.shared_noon_minutes(listings, date_from="20220905", date_to="20220906") == [
        "20220905_120000",
        "20220906_120000",
    ]


def test_shared_noon_minutes_is_empty_when_nothing_is_shared():
    listings = {"a": _listing("a", ["20220907_120000"]), "b": _listing("b", ["20220908_120000"])}
    assert ex.shared_noon_minutes(listings) == []
    assert ex.shared_noon_minutes({}) == []


# --- merge_by_excerpt_id --------------------------------------------------------------


def test_merge_keeps_unlisted_entries_adds_new_ids_and_sorts():
    existing = [{"excerpt_id": "b", "v": 1}, {"excerpt_id": "a", "v": 1}]
    merged = ex.merge_by_excerpt_id(existing, [{"excerpt_id": "c", "v": 2}])
    assert [e["excerpt_id"] for e in merged] == ["a", "b", "c"]
    assert merged[0] == {"excerpt_id": "a", "v": 1}


def test_merge_replaces_only_an_identical_excerpt_id():
    existing = [{"excerpt_id": "a", "v": 1}, {"excerpt_id": "a2", "v": 1}]
    merged = ex.merge_by_excerpt_id(existing, [{"excerpt_id": "a", "v": 9}])
    assert {e["excerpt_id"]: e["v"] for e in merged} == {"a": 9, "a2": 1}


def test_merge_keeps_two_excerpts_of_the_same_site():
    existing = [{"excerpt_id": "ind_D1_20220830_120000", "site_id": "ind_D1"}]
    new = [{"excerpt_id": "ind_D1_20220907_120000", "site_id": "ind_D1"}]
    merged = ex.merge_by_excerpt_id(existing, new)
    assert [e["excerpt_id"] for e in merged] == ["ind_D1_20220830_120000", "ind_D1_20220907_120000"]


def test_committed_reference_entries_survive_a_ladder_merge_byte_for_byte():
    # Reference entries only: the committed manifest also carries the real ladder entries (07-06),
    # which a re-extraction at the same minute would legitimately replace.
    committed = [e for e in json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))["excerpts"] if "surface" not in e]
    before = {e["excerpt_id"]: json.dumps(e, sort_keys=True) for e in committed}
    ladder = [{"excerpt_id": f"{s}_{MINUTE}", "site_id": s, "surface": "ladder"} for s in NEW_RUNG_SITES]
    merged = ex.merge_by_excerpt_id(copy.deepcopy(committed), ladder)
    after = {e["excerpt_id"]: json.dumps(e, sort_keys=True) for e in merged}
    assert len(merged) == len(committed) + 3
    for excerpt_id, text in before.items():
        assert after[excerpt_id] == text
    assert "ind_D1_20220830_120000" in after


# --- ladder entries and output names --------------------------------------------------


@pytest.fixture
def ladder_dirs(tmp_path, monkeypatch):
    ladder = tmp_path / "dashboard-next" / "public" / "audio" / "ladder"
    monkeypatch.setattr(ex, "REPO_ROOT", tmp_path)
    monkeypatch.setattr(ex, "LADDER_AUDIO_DIR", ladder)
    monkeypatch.setattr(ex, "MARRS_AUDIO_DIR", tmp_path / "dashboard-next" / "public" / "audio" / "marrs")
    return ladder


def test_ladder_entry_shape(ladder_dirs):
    excerpt = ex.extract_excerpt(_wav_bytes(), offset_s=15.0, duration_s=30.0)
    entry = ex.build_entry(
        "ind_D1", "ind_D1/ind_D1_20220907_120000.WAV", 57340106, excerpt, 15.0, 30.0, surface="ladder"
    )
    assert entry["excerpt_id"] == "ind_D1_20220907_120000"
    assert entry["surface"] == "ladder"
    assert entry["path"] == "dashboard-next/public/audio/ladder/ind_D1_20220907_120000.wav"
    assert entry["url_path"] == "/audio/ladder/ind_D1_20220907_120000.wav"
    assert entry["recorded_at_recorder_clock"] == "2022-09-07T12:00:00"
    assert entry["gain_db"] == 0 and entry["normalized"] is False and entry["timezone"] == "unverified"
    note = entry["selection_note"]
    assert "2022-09-07" in note and "12:00:00" in note and "15.0" in note and "30.0" in note
    assert (ladder_dirs / "ind_D1_20220907_120000.wav").is_file()
    assert entry["bytes"] == (ladder_dirs / "ind_D1_20220907_120000.wav").stat().st_size


def test_reference_entry_has_no_surface_flag_and_lands_in_the_marrs_folder(ladder_dirs):
    excerpt = ex.extract_excerpt(_wav_bytes(), offset_s=15.0, duration_s=30.0)
    entry = ex.build_entry("ind_D1", "ind_D1_20220830_120000.WAV", 1, excerpt, 15.0, 30.0)
    assert "surface" not in entry and "selection_note" not in entry
    assert entry["url_path"] == "/audio/marrs/ind_D1_20220830_120000.wav"
    assert entry["path"] == "dashboard-next/public/audio/marrs/ind_D1_20220830_120000.wav"


def test_output_name_comes_only_from_the_validated_basename(ladder_dirs):
    excerpt = ex.extract_excerpt(_wav_bytes(), offset_s=15.0, duration_s=30.0)
    # A directory part of the zip entry name is never used for the output path.
    entry = ex.build_entry("ind_D1", "../../evil/ind_D1_20220907_120000.WAV", 1, excerpt, 15.0, 30.0, surface="ladder")
    assert entry["path"] == "dashboard-next/public/audio/ladder/ind_D1_20220907_120000.wav"
    assert not (ladder_dirs.parent.parent.parent.parent / "evil").exists()
    for bad in ("not-a-timestamp.WAV", "..__20220907_120000.WAV", "a b_20220907_120000.WAV"):
        with pytest.raises(ValueError):
            ex.build_entry("ind_D1", bad, 1, excerpt, 15.0, 30.0, surface="ladder")


def test_gitignore_lets_ladder_wavs_be_committed_but_still_ignores_other_wavs():
    def ignored(path):
        return subprocess.run(["git", "check-ignore", "-q", path], cwd=REPO_ROOT).returncode == 0

    assert not ignored("dashboard-next/public/audio/ladder/ind_D1_20220907_120000.wav")
    assert ignored("dashboard-next/public/elsewhere/clip.wav")
    assert ignored("dashboard-next/public/audio/ladder/nested/clip.wav")


# --- main(): list-only and a full offline ladder extraction ----------------------------


def _fake_zip_world(monkeypatch, minutes_by_site, downloads):
    figshare = [
        {"name": f"{site}.zip", "download_url": f"https://example.invalid/{site}.zip", "size": 10_000_000, "id": i}
        for i, site in enumerate(sorted(minutes_by_site), start=1)
    ]
    monkeypatch.setattr(ex, "list_figshare_files", lambda: figshare)

    def fake_cd(url, size):
        site = url.rsplit("/", 1)[1][: -len(".zip")]
        return [
            {"filename": f"{site}/{site}_{m}.WAV", "offset": 0, "comp_size": 0, "uncomp_size": 0, "comp_method": 0}
            for m in minutes_by_site[site]
        ]

    def fake_download(url, entry):
        downloads.append(entry["filename"])
        return _wav_bytes()

    monkeypatch.setattr(ex, "get_zip_central_directory", fake_cd)
    monkeypatch.setattr(ex, "download_file_from_zip", fake_download)


def test_list_only_reads_central_directories_and_requests_no_wav(monkeypatch, capsys):
    downloads = []
    world = {
        "ind_D1": ["20220907_120000", "20220909_120000", "20220907_114200"],
        "ind_N1": ["20220907_120000", "20220909_120000"],
        "ind_R1": ["20220909_120000", "20220907_150000"],
        "ind_H1": ["20220909_120000", "20220907_120000"],
    }
    _fake_zip_world(monkeypatch, world, downloads)
    monkeypatch.setattr(
        sys, "argv", ["x", "--sites", ",".join(LADDER_SITES), "--excerpt-minute", MINUTE, "--list-only"]
    )
    assert ex.main() == 0
    out = capsys.readouterr().out
    assert downloads == []
    for site in LADDER_SITES:
        assert site in out
    assert "ind_D1: 20220907_120000 present" in out
    assert "ind_R1: 20220907_120000 MISSING" in out
    assert "20220909_120000" in out.split("shared")[-1]
    assert "bytes" in out


def test_list_only_reports_no_shared_noon_minute(monkeypatch, capsys):
    _fake_zip_world(monkeypatch, {"ind_D1": ["20220907_120000"], "ind_N1": ["20220908_120000"]}, [])
    monkeypatch.setattr(sys, "argv", ["x", "--sites", "ind_D1,ind_N1", "--list-only"])
    assert ex.main() == 0
    assert "no shared noon minute" in capsys.readouterr().out


def test_count_response_bytes_sums_content_and_restores_requests_get(monkeypatch):
    class Resp:
        content = b"abc"

    sentinel_calls = []

    def fake_get(*a, **k):
        sentinel_calls.append(a)
        return Resp()

    monkeypatch.setattr(ex.requests, "get", fake_get)
    with ex.count_response_bytes() as counter:
        ex.requests.get("u")
        ex.requests.get("u")
    assert counter["bytes"] == 6
    assert ex.requests.get is fake_get


def test_missing_target_minute_stops_the_run_before_any_download(monkeypatch, ladder_dirs, tmp_path):
    downloads = []
    world = {s: ["20220907_120000"] for s in NEW_RUNG_SITES}
    world["ind_R1"] = ["20220907_120100"]
    _fake_zip_world(monkeypatch, world, downloads)
    manifest = tmp_path / "audio-manifest.json"
    manifest.write_text(MANIFEST_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    monkeypatch.setattr(
        sys,
        "argv",
        ["x", "--sites", ",".join(NEW_RUNG_SITES), "--excerpt-minute", MINUTE, "--surface", "ladder", "--manifest", str(manifest)],
    )
    with pytest.raises(SystemExit) as exc:
        ex.main()
    assert "ind_R1" in str(exc.value) and MINUTE in str(exc.value)
    assert downloads == []
    assert not ladder_dirs.exists()


def test_excerpt_minute_without_ladder_surface_is_refused(monkeypatch, ladder_dirs, tmp_path):
    _fake_zip_world(monkeypatch, {"ind_D1": ["20220907_120000"]}, [])
    monkeypatch.setattr(sys, "argv", ["x", "--sites", "ind_D1", "--excerpt-minute", MINUTE, "--manifest", str(tmp_path / "m.json")])
    with pytest.raises(SystemExit):
        ex.main()


def test_ladder_extraction_end_to_end_keeps_every_committed_entry(monkeypatch, ladder_dirs, tmp_path):
    downloads = []
    _fake_zip_world(monkeypatch, {s: [MINUTE, "20220909_120000"] for s in NEW_RUNG_SITES}, downloads)
    manifest = tmp_path / "audio-manifest.json"
    # Start from the nine reference entries: the committed manifest also carries the real ladder
    # entries (07-06), which this faked run at the same minute would replace.
    committed = json.loads(MANIFEST_PATH.read_text(encoding="utf-8"))
    committed["excerpts"] = [e for e in committed["excerpts"] if "surface" not in e]
    manifest.write_text(json.dumps(committed, indent=2) + "\n", encoding="utf-8")

    monkeypatch.setattr(
        sys,
        "argv",
        ["x", "--sites", ",".join(NEW_RUNG_SITES), "--excerpt-minute", MINUTE, "--surface", "ladder", "--manifest", str(manifest)],
    )
    assert ex.main() == 0

    assert sorted(downloads) == sorted(f"{s}/{s}_{MINUTE}.WAV" for s in NEW_RUNG_SITES)
    result = json.loads(manifest.read_text(encoding="utf-8"))
    by_id = {e["excerpt_id"]: e for e in result["excerpts"]}

    # Every committed entry is kept byte for byte, including the ind_D1_20220830 reference entry
    # that a per-site key would have replaced.
    committed_by_id = {e["excerpt_id"]: e for e in committed["excerpts"]}
    for excerpt_id, entry in committed_by_id.items():
        assert json.dumps(by_id[excerpt_id], sort_keys=True) == json.dumps(entry, sort_keys=True)
    assert "ind_D1_20220830_120000" in by_id

    for site in NEW_RUNG_SITES:
        entry = by_id[f"{site}_{MINUTE}"]
        assert entry["surface"] == "ladder"
        assert entry["url_path"] == f"/audio/ladder/{site}_{MINUTE}.wav"
        assert (ladder_dirs / f"{site}_{MINUTE}.wav").is_file()
        assert entry["sample_rate_hz"] == 16000 and entry["gain_db"] == 0

    # The global reference selection rule is not rewritten by a ladder run.
    assert result["selection_rule"] == committed["selection_rule"]
    assert [e["excerpt_id"] for e in result["excerpts"]] == sorted(by_id)


def test_ladder_run_refuses_to_overwrite_a_committed_reference_excerpt(monkeypatch, ladder_dirs, tmp_path):
    downloads = []
    _fake_zip_world(monkeypatch, {"ind_N1": [MINUTE]}, downloads)
    manifest = tmp_path / "audio-manifest.json"
    manifest.write_text(MANIFEST_PATH.read_text(encoding="utf-8"), encoding="utf-8")
    monkeypatch.setattr(
        sys, "argv", ["x", "--sites", "ind_N1", "--excerpt-minute", MINUTE, "--surface", "ladder", "--manifest", str(manifest)]
    )
    with pytest.raises(SystemExit) as exc:
        ex.main()
    assert "ind_N1_20220907_120000" in str(exc.value)
    assert downloads == []
