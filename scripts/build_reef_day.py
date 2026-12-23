"""Build the reef-day assets: one day of real sound at the four South Sulawesi ladder sites.

Source: the MARRS dataset (Williams, Jones et al.; figshare article 29958062, DOI
10.5522/04/29958062, CC BY 4.0). For each of ind_D1, ind_N1, ind_R1 and ind_H1 the recorder made a
one-minute file at the top of every hour on 2022-09-08; the WAV headers say "(UTC+8)", so the times
are local (WITA). The 96 files are read by HTTP range from the per-site zips (not committed; see
docs/level-up.md) into data/marrs/diel-20220908/.

Outputs (committed):
- dashboard-next/public/reef-day/20220908/<site>.png: an 8-bit greyscale image per site, 24 hours side
  by side, HOUR_COLS columns per hour (the whole minute, power-averaged into equal time slices) and ROWS
  rows on a mel (pitch) axis from F_LOW to F_HIGH Hz (top row highest). Each value is the level in dB
  re full scale of the file, quantised onto the instrument's one fixed range (-120 to -50 dB, 255
  steps), computed exactly like the app's spectrogram (1024-point periodic Hann, hop 256, magnitudes
  normalised by 2 / sum(window)), then power-averaged. Uncalibrated: not sound pressure.
- dashboard-next/public/audio/reef-day/20220908/<site>_<HH>.wav: EXCERPT_S seconds of each hour's
  minute, starting at EXCERPT_OFFSET_S, 16 kHz mono 16-bit, gain 0 (the samples are copied, not
  changed).
- dashboard-next/public/reef-day/clips/<excerpt_id>.png: the same kind of picture for each gallery clip.
- dashboard-next/public/reef-day/20220908/manifest.json: sites, labels with who assigned them, every
  hour's source file name, sha256 of the source WAV and of the excerpt, the excerpt's rms, the mean
  power of each band over the whole minute, sunrise and sunset, and the axis definition.

Usage: .venv/bin/python scripts/build_reef_day.py [--check]
"""
from __future__ import annotations

import argparse
import hashlib
import json
import math
import re
import struct
import sys
import wave
import zlib
from datetime import date
from pathlib import Path

import numpy as np

ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = ROOT / "data" / "marrs" / "diel-20220908"
OUT_DIR = ROOT / "dashboard-next" / "public" / "reef-day" / "20220908"
AUDIO_DIR = ROOT / "dashboard-next" / "public" / "audio" / "reef-day" / "20220908"
CLIP_DIR = ROOT / "dashboard-next" / "public" / "reef-day" / "clips"
CLIP_MANIFEST = ROOT / "dashboard-next" / "src" / "data" / "audio-manifest.json"
CLIP_COLS = 480
SITES_JSON = ROOT / "contracts" / "bucket" / "v3" / "sites.json"

DAY = "2022-09-08"
UTC_OFFSET_H = 8
SITES = ["ind_D1", "ind_N1", "ind_R1", "ind_H1"]
FFT, HOP = 1024, 256
DB_MIN, DB_MAX = -120.0, -50.0
HOUR_COLS = 96
ROWS = 192
F_LOW, F_HIGH = 50.0, 8000.0
EXCERPT_OFFSET_S, EXCERPT_S = 25.0, 10.0
BANDS = {"low": (50.0, 800.0), "high": (2000.0, 7000.0)}
# Notes on the record, each with what it rests on. Interpretations say "probably"; no species is named.
NOTES = [
    {"hour": 0, "text": "steady tones, probably an engine",
     "basis": "Steady lines below 800 Hz in the 00:00 minute only, one near 485 Hz at both ind_N1 and ind_R1, 1 km apart; absent at 23:00 and 01:00."},
    {"hour": 6, "text": "crackle at its strongest",
     "basis": "The highest median level from 2 to 7 kHz of the 24 minutes, at all four sites."},
    {"hour": 11, "text": "probably boats",
     "basis": "Gliding harmonics and swelling passes below about 250 Hz; ind_R1 and ind_H1, 70 m apart, both show it at 11:00."},
    {"hour": 14, "text": "crackle at its thinnest",
     "basis": "The lowest median level from 2 to 7 kHz of the 24 minutes, at all four sites."},
]
CITATION = {
    "dataset": "MARRS",
    "title": "Coral Reef Soundscapes from a Global Restoration Programme",
    "authors": "Williams, Jones et al.",
    "doi": "10.5522/04/29958062",
    "licence": "CC BY 4.0",
    "licence_url": "https://creativecommons.org/licenses/by/4.0/",
}


def read_wav(path: Path) -> tuple[np.ndarray, int, bytes]:
    with wave.open(str(path)) as w:
        if w.getnchannels() != 1 or w.getsampwidth() != 2:
            raise ValueError(f"{path.name}: expected 16-bit mono")
        rate = w.getframerate()
        raw = w.readframes(w.getnframes())
    return np.frombuffer(raw, dtype="<i2"), rate, raw


def power_spectrogram(samples: np.ndarray) -> np.ndarray:
    """frames x bins power, normalised exactly like dashboard-next/src/features/instrument/dsp/stft.ts."""
    x = samples.astype(np.float64) / 32768.0
    win = 0.5 - 0.5 * np.cos(2 * np.pi * np.arange(FFT) / FFT)
    scale = 2.0 / win.sum()
    frames = 1 + (len(x) - FFT) // HOP
    idx = np.arange(FFT)[None, :] + HOP * np.arange(frames)[:, None]
    mag = np.abs(np.fft.rfft(x[idx] * win, axis=1)) * scale
    return mag ** 2


def mel(hz):
    return 2595.0 * np.log10(1.0 + np.asarray(hz, dtype=float) / 700.0)


def row_edges() -> np.ndarray:
    """Row edges evenly spaced on the mel (pitch) scale, so both cited bands get room."""
    return 700.0 * (10 ** (np.linspace(mel(F_LOW), mel(F_HIGH), ROWS + 1) / 2595.0) - 1.0)


def hour_tile(power: np.ndarray, rate: int, n_cols: int = HOUR_COLS) -> np.ndarray:
    """ROWS x n_cols uint8 levels (row 0 = highest frequency)."""
    freqs = np.arange(power.shape[1]) * rate / FFT
    slices = np.array_split(np.arange(power.shape[0]), n_cols)
    cols = np.stack([power[s].mean(axis=0) for s in slices])  # HOUR_COLS x bins
    edges = row_edges()
    tile = np.empty((ROWS, n_cols))
    for r in range(ROWS):
        lo, hi = edges[r], edges[r + 1]
        sel = (freqs >= lo) & (freqs < hi)
        if sel.any():
            col = cols[:, sel].mean(axis=1)
        else:  # a row narrower than one FFT bin takes the bin whose centre is nearest the row's centre
            col = cols[:, int(np.argmin(np.abs(freqs - (lo + hi) / 2)))]
        tile[ROWS - 1 - r] = col
    db = 10 * np.log10(np.maximum(tile, 1e-20))
    return np.clip(np.round((db - DB_MIN) / (DB_MAX - DB_MIN) * 255), 0, 255).astype(np.uint8)


def band_mean_db(power: np.ndarray, rate: int, lo: float, hi: float) -> float:
    """Mean power in [lo, hi) over every frame and bin, in dB re full scale (like levels.ts bandMeanDb)."""
    freqs = np.arange(power.shape[1]) * rate / FFT
    sel = (freqs >= lo) & (freqs < hi)
    return round(10 * math.log10(max(float(power[:, sel].mean()), 1e-20)), 2)


def band_median_db(power: np.ndarray, rate: int, lo: float, hi: float) -> float:
    """The median frame's level in [lo, hi): what the band is usually doing, not carried by a few loud snaps."""
    freqs = np.arange(power.shape[1]) * rate / FFT
    sel = (freqs >= lo) & (freqs < hi)
    return round(10 * math.log10(max(float(np.median(power[:, sel].mean(axis=1))), 1e-20)), 2)


def header_facts(raw: bytes) -> dict:
    """What the AudioMoth wrote into the file: its clock's offset, gain and its own temperature (inside the case)."""
    m = re.search(rb"Recorded at (\d\d:\d\d:\d\d) (\d\d)/(\d\d)/(\d{4}) \((UTC[+-]\d+)\).*? at (\w+) gain .*?temperature was (-?[\d.]+)C", raw[:1024])
    if not m:
        raise ValueError("no AudioMoth comment in the header")
    clock, dd, mm, yyyy, zone, gain, temp = (g.decode() for g in m.groups())
    return {"recorded_at": f"{yyyy}-{mm}-{dd}T{clock}", "zone": zone, "gain": gain, "recorder_temp_c": float(temp)}


def rms_dbfs(samples: np.ndarray) -> float:
    x = samples.astype(np.float64) / 32768.0
    return round(20 * math.log10(max(float(np.sqrt(np.mean(x ** 2))), 1e-10)), 2)


def solar_events(lat: float, lon: float, day: date, utc_offset_h: float) -> dict[str, str]:
    """Sunrise and sunset (local clock, HH:MM) by the NOAA solar position equations, zenith 90.833 deg."""
    n = day.timetuple().tm_yday
    out = {}
    for name, sign in (("sunrise", -1), ("sunset", 1)):
        g = 2 * math.pi / 365 * (n - 1 + (12 - 12) / 24)
        eq = 229.18 * (0.000075 + 0.001868 * math.cos(g) - 0.032077 * math.sin(g) - 0.014615 * math.cos(2 * g) - 0.040849 * math.sin(2 * g))
        decl = 0.006918 - 0.399912 * math.cos(g) + 0.070257 * math.sin(g) - 0.006758 * math.cos(2 * g) + 0.000907 * math.sin(2 * g) - 0.002697 * math.cos(3 * g) + 0.00148 * math.sin(3 * g)
        phi = math.radians(lat)
        ha = math.degrees(math.acos(math.cos(math.radians(90.833)) / (math.cos(phi) * math.cos(decl)) - math.tan(phi) * math.tan(decl)))
        utc_min = 720 - 4 * (lon - sign * ha) - eq
        local = utc_min + utc_offset_h * 60
        out[name] = f"{int(local // 60):02d}:{int(round(local % 60)):02d}"
    return out


def png_gray(a: np.ndarray) -> bytes:
    h, w = a.shape
    raw = b"".join(b"\x00" + a[y].tobytes() for y in range(h))

    def chunk(t: bytes, d: bytes) -> bytes:
        return struct.pack(">I", len(d)) + t + d + struct.pack(">I", zlib.crc32(t + d) & 0xFFFFFFFF)

    data = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 0, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    return data


def wav_bytes(samples: np.ndarray, rate: int) -> bytes:
    import io
    buf = io.BytesIO()
    with wave.open(buf, "wb") as w:
        w.setnchannels(1)
        w.setsampwidth(2)
        w.setframerate(rate)
        w.writeframes(samples.astype("<i2").tobytes())
    return buf.getvalue()


def sha256(b: bytes) -> str:
    return hashlib.sha256(b).hexdigest()


def clip_pictures() -> dict[str, bytes]:
    """The same picture for each gallery clip already committed under public/audio, whole clip, CLIP_COLS wide."""
    files = {}
    for sample in json.loads(CLIP_MANIFEST.read_text())["gallery"]["samples"]:
        samples, rate, _ = read_wav(ROOT / "dashboard-next" / "public" / sample["audio_path"].lstrip("/"))
        png = png_gray(hour_tile(power_spectrogram(samples), rate, CLIP_COLS))
        files[str((CLIP_DIR / f"{sample['id']}.png").relative_to(ROOT))] = png
    return files


def build() -> dict[str, bytes]:
    sites_doc = json.loads(SITES_JSON.read_text())
    by_id = {s["site_id"]: s for s in (sites_doc.get("sites") if isinstance(sites_doc, dict) else sites_doc)}
    files: dict[str, bytes] = clip_pictures()
    manifest_sites = []
    for site in SITES:
        meta = by_id[site]
        tiles, hours = [], []
        for h in range(24):
            name = f"{site}_20220908_{h:02d}0000.WAV"
            path = SRC_DIR / name
            samples, rate, raw = read_wav(path)
            power = power_spectrogram(samples)
            header = header_facts(path.read_bytes())
            if header["recorded_at"] != f"{DAY}T{h:02d}:00:00" or header["zone"] != f"UTC+{UTC_OFFSET_H}":
                raise ValueError(f"{name}: the header says {header}")
            tiles.append(hour_tile(power, rate))
            start = int(EXCERPT_OFFSET_S * rate)
            excerpt = samples[start:start + int(EXCERPT_S * rate)]
            excerpt_wav = wav_bytes(excerpt, rate)
            excerpt_name = f"{site}_{h:02d}.wav"
            files[str((AUDIO_DIR / excerpt_name).relative_to(ROOT))] = excerpt_wav
            hours.append({
                "hour": h,
                "recorded_at": f"{DAY}T{h:02d}:00:00",
                "source_file": name,
                "source_sha256": sha256(path.read_bytes()),
                "source_seconds": round(len(samples) / rate, 3),
                "url_path": f"/audio/reef-day/20220908/{excerpt_name}",
                "excerpt_sha256": sha256(excerpt_wav),
                "excerpt_offset_s": EXCERPT_OFFSET_S,
                "excerpt_s": EXCERPT_S,
                "excerpt_rms_dbfs": rms_dbfs(excerpt),
                "band_mean_db": {k: band_mean_db(power, rate, lo, hi) for k, (lo, hi) in BANDS.items()},
                "band_median_db": {k: band_median_db(power, rate, lo, hi) for k, (lo, hi) in BANDS.items()},
                "gain_setting": header["gain"],
                "recorder_temp_c": header["recorder_temp_c"],
            })
        image = np.concatenate(tiles, axis=1)
        png = png_gray(image)
        files[str((OUT_DIR / f"{site}.png").relative_to(ROOT))] = png
        manifest_sites.append({
            "site_id": site,
            "status": meta["status"],
            "lat": meta["latitude"],
            "lon": meta["longitude"],
            "label": {
                "label_original": meta["label_original"],
                "label_definition": meta["label_definition"],
                "label_assigned_by": meta["label_assigned_by"],
            },
            "image": f"/reef-day/20220908/{site}.png",
            "image_sha256": sha256(png),
            "hours": hours,
        })
    lat = sum(s["lat"] for s in manifest_sites) / len(manifest_sites)
    lon = sum(s["lon"] for s in manifest_sites) / len(manifest_sites)
    manifest = {
        "schema": "reef-day/1",
        "day": DAY,
        "utc_offset_hours": UTC_OFFSET_H,
        "timezone_note": "Recorder clock; the MARRS WAV headers say (UTC+8), local time (WITA).",
        "place": "Bontosua reef, Spermonde Archipelago, South Sulawesi, Indonesia",
        "sun": {**solar_events(lat, lon, date(2022, 9, 8), UTC_OFFSET_H), "method": "NOAA solar position equations at the sites' mean position, zenith 90.833 deg"},
        "citation": CITATION,
        "axis": {
            "frequency": {"scale": "mel", "formula": "2595 log10(1 + f / 700)", "low_hz": F_LOW, "high_hz": F_HIGH, "rows": ROWS, "row_0": "highest"},
            "time": {"hours": 24, "columns_per_hour": HOUR_COLS, "each_hour": "the one minute recorded from HH:00:00, power-averaged into equal slices"},
            "level": {"db_min": DB_MIN, "db_max": DB_MAX, "steps": 255, "unit": "dB re full scale of the file, uncalibrated", "fft": FFT, "hop": HOP, "window": "hann (periodic)"},
        },
        "notes": NOTES,
        "bands": {k: {"low_hz": lo, "high_hz": hi} for k, (lo, hi) in BANDS.items()},
        "sites": manifest_sites,
    }
    files[str((OUT_DIR / "manifest.json").relative_to(ROOT))] = (json.dumps(manifest, indent=2, ensure_ascii=False) + "\n").encode()
    return files


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--check", action="store_true", help="rebuild in memory and fail if any committed output differs")
    args = ap.parse_args()
    files = build()
    if args.check:
        bad = [p for p, b in files.items() if not (ROOT / p).exists() or (ROOT / p).read_bytes() != b]
        if bad:
            print("out of date:", *bad, sep="\n  ")
            return 1
        print(f"OK: {len(files)} reef-day files match the build")
        return 0
    for p, b in files.items():
        (ROOT / p).parent.mkdir(parents=True, exist_ok=True)
        (ROOT / p).write_bytes(b)
    print(f"wrote {len(files)} files")
    return 0


if __name__ == "__main__":
    sys.exit(main())
