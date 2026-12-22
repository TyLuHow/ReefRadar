#!/usr/bin/env python3
"""
Extract real, rule-selected MARRS excerpts from figshare site zips and write
a committed provenance manifest.

Per D-05/D-06/D-07 (Phase 1 Plan 3):
  - Selection is rule-based and deterministic (see select_file()).
  - Excerpts are served at the NATIVE sample rate (16 kHz) with ZERO gain
    change -- no resampling, no peak scaling of any kind. Do not reuse
    prepare_comparison_audio.py's level-matching step; this script never
    imports from it and never alters sample amplitude.
  - Every excerpt's provenance (source zip, source file, recorder-clock
    timestamp marked timezone-unverified, offset, duration, sha256,
    dataset DOI/licence) is recorded in data/audio-manifest.json.

Reuses the already-correct HTTP-Range central-directory reader from
scripts/download_marrs_samples.py (get_zip_central_directory,
download_file_from_zip) rather than re-implementing ZIP64 parsing.

Phase 7 (plan 07-02) adds the same-minute recovery-ladder extraction:
  - --excerpt-minute YYYYMMDD_HHMMSS selects that exact recorder-clock file for
    every site (a site without it stops the run, never a nearest-file fallback).
  - --surface ladder writes under dashboard-next/public/audio/ladder/ and flags
    each manifest entry "surface": "ladder" with a per-entry "selection_note";
    the gallery and compare builders skip flagged entries.
  - --list-only reads each site's zip central directory only (no WAV request) and
    reports whether the minute exists and which noon minutes (6 to 13 Sept 2022)
    every requested site shares, with the central-directory bytes read.
  - The manifest is merged by excerpt_id, so every committed entry is kept.

Usage:
    py -3.12 scripts/extract_marrs_excerpts.py --sites ind_H1
    py -3.12 scripts/extract_marrs_excerpts.py --sites ind_D1,ind_N1,ind_R1

    # 07-06, listing only (no WAV downloaded); the owner approves this step first:
    py -3.12 scripts/extract_marrs_excerpts.py --list-only \
        --sites ind_D1,ind_N1,ind_R1,ind_H1 --excerpt-minute 20220907_120000
    # 07-06, extraction after the owner's go-ahead (ind_N1_20220907_120000 is already committed):
    py -3.12 scripts/extract_marrs_excerpts.py --sites ind_D1,ind_R1,ind_H1 \
        --excerpt-minute 20220907_120000 --surface ladder
    # then regenerate every consumer (labels first, then mirrors and attribution):
    py -3.12 scripts/build_gallery_manifest.py
    py -3.12 scripts/build_audio_consumers.py
"""

import argparse
import hashlib
import io
import json
import os
import re
import sys
import wave
from contextlib import contextmanager
from datetime import datetime
from pathlib import Path

import numpy as np
import requests

# Make the sibling download_marrs_samples module importable regardless of cwd.
SCRIPTS_DIR = Path(__file__).resolve().parent
if str(SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(SCRIPTS_DIR))

from download_marrs_samples import get_zip_central_directory, download_file_from_zip  # noqa: E402

REPO_ROOT = SCRIPTS_DIR.parent
MARRS_AUDIO_DIR = REPO_ROOT / "dashboard-next" / "public" / "audio" / "marrs"
LADDER_AUDIO_DIR = REPO_ROOT / "dashboard-next" / "public" / "audio" / "ladder"
DEFAULT_MANIFEST_PATH = REPO_ROOT / "data" / "audio-manifest.json"
SITES_SNAPSHOT_PATH = REPO_ROOT / "data" / "snapshots" / "api-sites.json"

FIGSHARE_API_URL = "https://api.figshare.com/v2/articles/29958062/files"
FIGSHARE_DOI = "10.5522/04/29958062"

# Matches "<anything>_<YYYYMMDD>_<HHMMSS>.WAV" (case-insensitive extension).
# The site-id prefix itself may contain underscores (e.g. "ind_H1"), so the
# prefix is captured non-greedily rather than restricted to \w+.
TIMESTAMP_RE = re.compile(r"^(?P<prefix>.+)_(?P<date>\d{8})_(?P<time>\d{6})\.WAV$", re.IGNORECASE)

# An output file name is built only from a basename that passes TIMESTAMP_RE AND this
# character allow-list (T-07-06): no directory part, no leading dot, no spaces.
SAFE_EXCERPT_ID_RE = re.compile(r"^[A-Za-z0-9][A-Za-z0-9_-]*$")
MINUTE_RE = re.compile(r"^\d{8}_\d{6}$")
SURFACE_CHOICES = ("ladder",)


def list_figshare_files():
    """Paginate the figshare article's file listing until a short page."""
    files = []
    page = 1
    while True:
        resp = requests.get(FIGSHARE_API_URL, params={"page": page, "page_size": 100}, timeout=30)
        resp.raise_for_status()
        batch = resp.json()
        files.extend(batch)
        if len(batch) < 100:
            break
        page += 1
    return files


def build_figshare_lookup(files):
    """site_id -> {download_url, size, id} for every real site zip."""
    lookup = {}
    for f in files:
        name = f.get("name", "")
        if not name.lower().endswith(".zip"):
            continue
        site_id = name[: -len(".zip")]
        if site_id.startswith("detections_"):
            continue
        lookup[site_id] = {
            "download_url": f["download_url"],
            "size": f["size"],
            "id": f["id"],
        }
    return lookup


def parse_timestamp(basename):
    """Return (date_str YYYYMMDD, time_str HHMMSS, datetime) or None."""
    m = TIMESTAMP_RE.match(basename)
    if not m:
        return None
    date_str, time_str = m.group("date"), m.group("time")
    try:
        dt = datetime.strptime(date_str + time_str, "%Y%m%d%H%M%S")
    except ValueError:
        return None
    return date_str, time_str, dt


def select_file(filenames, target_time="12:00:00", skip_days=1):
    """
    Rule-based, deterministic selection.

    From WAV basenames shaped <prefix>_<YYYYMMDD>_<HHMMSS>.WAV, pick the file
    on the deployment day (first recorded date + skip_days) whose time is
    nearest the target; falls forward to the next date that has files if the
    target date itself has none; ties resolve to the earlier time;
    non-matching names are ignored.
    """
    parsed = []
    for fn in filenames:
        result = parse_timestamp(fn)
        if result is None:
            continue
        _, _, dt = result
        parsed.append((fn, dt))

    if not parsed:
        raise ValueError(
            "No files match the expected <prefix>_YYYYMMDD_HHMMSS.WAV naming pattern"
        )

    parsed.sort(key=lambda item: item[1])
    dates = sorted({dt.date() for _, dt in parsed})
    first_date = dates[0]
    target_date = first_date.toordinal() + skip_days
    from datetime import date as _date

    target_date = _date.fromordinal(target_date)

    candidate_dates = [d for d in dates if d >= target_date]
    if not candidate_dates:
        raise ValueError(
            f"No files available on or after target date {target_date} "
            f"(first recorded date {first_date}, skip_days={skip_days})"
        )
    chosen_date = candidate_dates[0]

    th, tm, ts = (int(x) for x in target_time.split(":"))
    target_seconds = th * 3600 + tm * 60 + ts

    same_date = [(fn, dt) for fn, dt in parsed if dt.date() == chosen_date]

    def sort_key(item):
        _, dt = item
        seconds = dt.hour * 3600 + dt.minute * 60 + dt.second
        return (abs(seconds - target_seconds), seconds)

    best_fn, _ = min(same_date, key=sort_key)
    return best_fn


def select_by_minute(basenames, minute):
    """
    Return the basename recorded at exactly `minute` (YYYYMMDD_HHMMSS, recorder
    clock), or None. Never falls back to a nearby file: a caller that needs the
    same minute from every site must be told when one site lacks it.
    """
    for fn in sorted(basenames):
        m = TIMESTAMP_RE.match(fn)
        if m and f"{m.group('date')}_{m.group('time')}" == minute:
            return fn
    return None


def shared_noon_minutes(listings, date_from="20220906", date_to="20220913", hour="12"):
    """
    `listings` maps site_id -> iterable of WAV basenames. Return the sorted
    YYYYMMDD_HHMMSS minutes that every site has, on a date in [date_from,
    date_to] (inclusive) and in clock hour `hour`. Empty when nothing is shared
    or there are no listings. Pure: no network.
    """
    per_site = []
    for basenames in listings.values():
        minutes = set()
        for fn in basenames:
            m = TIMESTAMP_RE.match(fn)
            if not m:
                continue
            date_str, time_str = m.group("date"), m.group("time")
            if date_from <= date_str <= date_to and time_str[:2] == hour:
                minutes.add(f"{date_str}_{time_str}")
        per_site.append(minutes)
    if not per_site:
        return []
    return sorted(set.intersection(*per_site))


def merge_by_excerpt_id(existing_excerpts, new_entries):
    """
    Key the manifest by excerpt_id, not site_id: every existing entry whose
    excerpt_id is not in new_entries is kept unchanged, new ids are added, and
    only an identical excerpt_id is replaced. Sorted by excerpt_id.
    """
    by_id = {e["excerpt_id"]: e for e in existing_excerpts}
    for entry in new_entries:
        by_id[entry["excerpt_id"]] = entry
    return sorted(by_id.values(), key=lambda e: e["excerpt_id"])


def safe_excerpt_id(source_filename):
    """
    The excerpt id (and so the output file name) comes only from the basename of
    the zip entry, validated by TIMESTAMP_RE and a character allow-list; any
    directory part of the zip entry is discarded (T-07-06).
    """
    basename = os.path.basename(source_filename.replace("\\", "/"))
    if TIMESTAMP_RE.match(basename) is None:
        raise ValueError(f"Unsafe or unexpected WAV name {basename!r}: not <prefix>_YYYYMMDD_HHMMSS.WAV")
    excerpt_id = os.path.splitext(basename)[0]
    if SAFE_EXCERPT_ID_RE.match(excerpt_id) is None:
        raise ValueError(f"Unsafe excerpt id {excerpt_id!r}: only letters, digits, '_' and '-' are allowed")
    return excerpt_id


def surface_target(surface):
    """(output directory, public url prefix) for a surface; None is the reference set."""
    if surface is None:
        return MARRS_AUDIO_DIR, "/audio/marrs"
    if surface == "ladder":
        return LADDER_AUDIO_DIR, "/audio/ladder"
    raise ValueError(f"Unknown surface {surface!r}; expected one of {SURFACE_CHOICES}")


@contextmanager
def count_response_bytes():
    """Count the response body bytes of every requests.get inside the block (listing-only reporting)."""
    counter = {"bytes": 0}
    original = requests.get

    def counting_get(*args, **kwargs):
        resp = original(*args, **kwargs)
        counter["bytes"] += len(resp.content)
        return resp

    requests.get = counting_get
    try:
        yield counter
    finally:
        requests.get = original


def extract_excerpt(wav_bytes, offset_s=15.0, duration_s=30.0):
    """
    Slice a byte-for-byte excerpt out of source WAV bytes. No resampling,
    no gain change of any kind (D-07). Raises if the source is not
    16000 Hz / 16-bit / mono, or is shorter than offset_s + duration_s.
    """
    buf = io.BytesIO(wav_bytes)
    with wave.open(buf, "rb") as wf:
        channels = wf.getnchannels()
        sampwidth = wf.getsampwidth()
        framerate = wf.getframerate()
        nframes = wf.getnframes()

        if framerate != 16000:
            raise ValueError(f"Expected 16000 Hz source audio, got {framerate} Hz")
        if sampwidth != 2:
            raise ValueError(f"Expected 16-bit (2-byte) samples, got {sampwidth * 8}-bit")
        if channels != 1:
            raise ValueError(f"Expected mono source audio, got {channels} channels")

        start_frame = int(round(offset_s * framerate))
        duration_frames = int(round(duration_s * framerate))
        if nframes < start_frame + duration_frames:
            raise ValueError(
                f"Source too short: has {nframes} frames, "
                f"need {start_frame + duration_frames} (offset {offset_s}s + duration {duration_s}s)"
            )

        wf.setpos(start_frame)
        frames = wf.readframes(duration_frames)

    return {
        "frames": frames,
        "channels": channels,
        "sampwidth": sampwidth,
        "framerate": framerate,
        "nframes": duration_frames,
    }


def write_wav(path, excerpt):
    """Write excerpt frames unchanged, using the source's own WAV params."""
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(excerpt["channels"])
        wf.setsampwidth(excerpt["sampwidth"])
        wf.setframerate(excerpt["framerate"])
        wf.writeframes(excerpt["frames"])


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def compute_rms_dbfs(frames_bytes):
    """Informational only -- measured, never used to alter the audio."""
    arr = np.frombuffer(frames_bytes, dtype="<i2").astype(np.float64)
    if arr.size == 0:
        return None
    rms = float(np.sqrt(np.mean(arr ** 2)))
    if rms <= 0:
        return -120.0
    return round(20.0 * np.log10(rms / 32768.0), 2)


def load_site_snapshot_ids():
    if not SITES_SNAPSHOT_PATH.exists():
        return None
    with open(SITES_SNAPSHOT_PATH) as f:
        data = json.load(f)
    return {s["site_id"] for s in data.get("sites", [])}


def build_entry(site_id, source_filename, figshare_file_id, excerpt, offset_s, duration_s, surface=None):
    """
    Write the excerpt WAV under the surface's folder and return its manifest
    entry. The file name is `<excerpt_id>.wav` from the validated basename only.
    """
    excerpt_id = safe_excerpt_id(source_filename)
    ts = parse_timestamp(f"{excerpt_id}.WAV")
    _, _, recorded_dt = ts

    audio_dir, url_prefix = surface_target(surface)
    output_filename = f"{excerpt_id}.wav"
    output_path = audio_dir / output_filename
    write_wav(output_path, excerpt)

    entry = {
        "excerpt_id": excerpt_id,
        "site_id": site_id,
        "source_zip": f"{site_id}.zip",
        "source_file": source_filename,
        "figshare_file_id": figshare_file_id,
        "recorded_at_recorder_clock": recorded_dt.strftime("%Y-%m-%dT%H:%M:%S"),
        "timezone": "unverified",
        "time_of_day_recorder_clock": recorded_dt.strftime("%H:%M"),
        "offset_s": offset_s,
        "duration_s": duration_s,
        "sample_rate_hz": excerpt["framerate"],
        "channels": excerpt["channels"],
        "bits_per_sample": excerpt["sampwidth"] * 8,
        "gain_db": 0,
        "normalized": False,
        "path": str(output_path.relative_to(REPO_ROOT)).replace("\\", "/"),
        "url_path": f"{url_prefix}/{output_filename}",
        "sha256": sha256_file(output_path),
        "rms_dbfs": compute_rms_dbfs(excerpt["frames"]),
        "bytes": output_path.stat().st_size,
    }
    if surface is not None:
        entry["surface"] = surface
        entry["selection_note"] = (
            f"Same recorder-clock minute ({recorded_dt.strftime('%Y-%m-%d %H:%M:%S')}) cut from "
            f"every {surface} rung site; offset {offset_s}s into the file, duration {duration_s}s, "
            "native sample rate, no gain change."
        )
    return entry


def read_wav_listing(site_id, figshare_lookup):
    """Read one site's zip central directory (no WAV request). Returns (wav_entries, bytes_read)."""
    file_info = figshare_lookup[site_id]
    print(f"[{site_id}] reading zip central directory ({file_info['size'] / (1024 * 1024):.0f} MB archive)...")
    with count_response_bytes() as counter:
        entries = get_zip_central_directory(file_info["download_url"], file_info["size"])
    wav_entries = [
        e
        for e in entries
        if e["filename"].upper().endswith(".WAV") and not e["filename"].startswith("__MACOSX")
    ]
    return wav_entries, counter["bytes"]


def resolve_site(site_id, figshare_lookup, args):
    """
    Read the central directory and pick the source file (no WAV downloaded yet).
    With --excerpt-minute the exact minute is required; a site without it stops
    the run naming the site and the minute (never a substitute).
    """
    wav_entries, _ = read_wav_listing(site_id, figshare_lookup)
    if not wav_entries:
        raise SystemExit(f"ERROR: no WAV files found in {site_id}.zip central directory")

    basenames = sorted(os.path.basename(e["filename"]) for e in wav_entries)
    print(f"[{site_id}] first 3 WAV basenames (spot-check): {basenames[:3]}")

    if args.excerpt_minute:
        chosen_basename = select_by_minute(basenames, args.excerpt_minute)
        if chosen_basename is None:
            raise SystemExit(
                f"ERROR: site {site_id} has no recording at recorder-clock minute {args.excerpt_minute}. "
                "Not substituting a nearby file -- stopping."
            )
    else:
        chosen_basename = select_file(basenames, args.target_time, args.skip_days)
    chosen_entry = next(e for e in wav_entries if os.path.basename(e["filename"]) == chosen_basename)
    return {"file_info": figshare_lookup[site_id], "basename": chosen_basename, "entry": chosen_entry}


def process_site(site_id, resolved, args, existing_by_id):
    file_info = resolved["file_info"]
    chosen_basename = resolved["basename"]
    chosen_entry = resolved["entry"]
    surface = args.surface

    excerpt_id = safe_excerpt_id(chosen_basename)
    audio_dir, _ = surface_target(surface)
    output_filename = f"{excerpt_id}.wav"
    output_path = audio_dir / output_filename
    existing_entry = existing_by_id.get(excerpt_id)

    if (
        output_path.exists()
        and existing_entry is not None
        and existing_entry.get("sha256") == sha256_file(output_path)
    ):
        print(f"[{site_id}] {output_filename} already present with matching sha256 -- skipping download")
        return existing_entry

    print(f"[{site_id}] downloading {chosen_basename} via HTTP range request...")
    wav_bytes = download_file_from_zip(file_info["download_url"], chosen_entry)
    excerpt = extract_excerpt(wav_bytes, offset_s=args.offset, duration_s=args.duration)
    entry = build_entry(
        site_id, chosen_entry["filename"], file_info["id"], excerpt, args.offset, args.duration, surface=surface
    )
    print(f"[{site_id}] wrote {entry['path']} ({entry['bytes']} bytes, rms {entry['rms_dbfs']} dBFS)")
    return entry


def list_only(sites, figshare_lookup, args):
    """Print, from central directories only, what exists and which noon minutes every site shares."""
    listings = {}
    total_bytes = 0
    for site_id in sites:
        wav_entries, bytes_read = read_wav_listing(site_id, figshare_lookup)
        total_bytes += bytes_read
        basenames = sorted(os.path.basename(e["filename"]) for e in wav_entries)
        listings[site_id] = basenames
        line = f"{site_id}: {len(basenames)} WAV file(s) listed, {bytes_read} bytes of central directory read"
        print(line)
        if args.excerpt_minute:
            found = select_by_minute(basenames, args.excerpt_minute)
            state = "present" if found else "MISSING"
            print(f"{site_id}: {args.excerpt_minute} {state}")

    shared = shared_noon_minutes(listings)
    print(f"Noon minutes (hour 12) between 2022-09-06 and 2022-09-13 shared by all of {', '.join(sites)}:")
    if shared:
        for minute in shared:
            print(f"  {minute}")
    else:
        print("  no shared noon minute")
    print(f"Total central-directory bytes read: {total_bytes} (no WAV entry requested)")
    return 0


def main():
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--sites", required=True, help="Comma-separated site ids, e.g. ind_H1,ind_D1")
    parser.add_argument("--target-time", default="12:00:00")
    parser.add_argument("--skip-days", type=int, default=1)
    parser.add_argument("--offset", type=float, default=15.0)
    parser.add_argument("--duration", type=float, default=30.0)
    parser.add_argument("--manifest", default=str(DEFAULT_MANIFEST_PATH))
    parser.add_argument(
        "--excerpt-minute",
        default=None,
        help="Select exactly this recorder-clock file (YYYYMMDD_HHMMSS) for every site; a site without it stops the run",
    )
    parser.add_argument(
        "--surface",
        choices=SURFACE_CHOICES,
        default=None,
        help="Write under public/audio/<surface>/ and flag each manifest entry (the gallery and compare builders skip it)",
    )
    parser.add_argument(
        "--list-only",
        action="store_true",
        help="Read only the zip central directories and report; request no WAV and write nothing",
    )
    args = parser.parse_args()

    sites = [s.strip() for s in args.sites.split(",") if s.strip()]
    if not sites:
        raise SystemExit("ERROR: --sites produced an empty site list")
    if args.excerpt_minute and not MINUTE_RE.match(args.excerpt_minute):
        raise SystemExit("ERROR: --excerpt-minute must look like YYYYMMDD_HHMMSS, e.g. 20220907_120000")
    if not args.list_only and args.excerpt_minute and args.surface is None:
        raise SystemExit(
            "ERROR: --excerpt-minute writes outside the nine-file reference set and requires --surface ladder."
        )
    if not args.list_only and args.surface and not args.excerpt_minute:
        raise SystemExit("ERROR: --surface ladder requires --excerpt-minute (same-minute clips).")

    manifest_path = Path(args.manifest)

    existing_manifest = {}
    if manifest_path.exists():
        with open(manifest_path) as f:
            existing_manifest = json.load(f)
    existing_by_id = {e["excerpt_id"]: e for e in existing_manifest.get("excerpts", [])}

    print("Fetching figshare file listing...")
    figshare_files = list_figshare_files()
    figshare_lookup = build_figshare_lookup(figshare_files)

    snapshot_ids = load_site_snapshot_ids()

    # Fail fast and loudly rather than silently substituting -- do all
    # membership checks before downloading anything.
    missing_from_figshare = [s for s in sites if s not in figshare_lookup]
    if missing_from_figshare:
        raise SystemExit(
            f"ERROR: site(s) not found in the figshare file listing: {missing_from_figshare}. "
            "Not substituting silently -- stopping."
        )
    if snapshot_ids is not None:
        missing_from_sites = [s for s in sites if s not in snapshot_ids]
        if missing_from_sites:
            raise SystemExit(
                f"ERROR: site(s) not found in data/snapshots/api-sites.json: {missing_from_sites}. "
                "Not substituting silently -- stopping."
            )

    if args.list_only:
        return list_only(sites, figshare_lookup, args)

    # Resolve every site's source file first (central directories only), so a site that
    # lacks the requested minute stops the run before any WAV is downloaded.
    resolved_by_site = {site_id: resolve_site(site_id, figshare_lookup, args) for site_id in sites}

    if args.surface is not None:
        # A surface run never turns a committed reference excerpt into a flagged one.
        for site_id, resolved in resolved_by_site.items():
            excerpt_id = safe_excerpt_id(resolved["basename"])
            committed = existing_by_id.get(excerpt_id)
            if committed is not None and committed.get("surface") != args.surface:
                raise SystemExit(
                    f"ERROR: {excerpt_id} is already a committed reference excerpt (site {site_id}); "
                    f"a --surface {args.surface} run must not replace it. Leave this site out of --sites."
                )

    new_entries = [
        process_site(site_id, resolved_by_site[site_id], args, existing_by_id) for site_id in sites
    ]

    excerpts = merge_by_excerpt_id(existing_manifest.get("excerpts", []), new_entries)

    if args.surface is not None and existing_manifest.get("selection_rule"):
        # The global rule describes the reference excerpts; a ladder run records its rule per entry.
        selection_rule = existing_manifest["selection_rule"]
    else:
        selection_rule = (
            "For each site, among WAV files named <site>_<YYYYMMDD>_<HHMMSS>.WAV, select the "
            f"file on the date (first recorded date + {args.skip_days} day(s)) whose "
            f"recorder-clock time is nearest {args.target_time}; if no files exist on that "
            "date, fall forward to the next date that has files; ties resolve to the earlier "
            "time. Offset into the selected file is "
            f"{args.offset}s, excerpt duration is {args.duration}s."
        )

    manifest = {
        "schema_version": 1,
        "dataset": {
            "citation_id": "marrs",
            "doi": FIGSHARE_DOI,
            "licence": "CC BY 4.0",
            "figshare_article": 29958062,
        },
        "selection_rule": selection_rule,
        "timezone_note": (
            "Filename timestamps are the recorder clock; timezone unverified until Phase 8 (DATA-02)."
        ),
        "excerpts": excerpts,
    }

    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    with open(manifest_path, "w") as f:
        json.dump(manifest, f, indent=2)
        f.write("\n")

    print(f"\nWrote {manifest_path} with {len(excerpts)} excerpt(s).")
    return 0


if __name__ == "__main__":
    sys.exit(main())
