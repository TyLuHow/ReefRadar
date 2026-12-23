"""The reef-day builder: axis, levels, sun times and the committed record (the source WAVs are not committed)."""
import hashlib
import json
import math
import struct
import sys
import zlib
from datetime import date
from pathlib import Path

import numpy as np
import pytest

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "scripts"))
import build_reef_day as b  # noqa: E402

RATE = 16000


def tone(hz, amplitude, seconds=2.0):
    t = np.arange(int(RATE * seconds)) / RATE
    return np.round(amplitude * 32767 * np.sin(2 * np.pi * hz * t)).astype("<i2")


def png_pixels(path):
    data = path.read_bytes()
    w, h, depth, colour = struct.unpack(">IIBB", data[16:26])
    assert (depth, colour) == (8, 0)
    raw, pos = b"", 8
    while pos < len(data):
        n, kind = struct.unpack(">I4s", data[pos:pos + 8])
        if kind == b"IDAT":
            raw += data[pos + 8:pos + 8 + n]
        pos += 12 + n
    rows = np.frombuffer(zlib.decompress(raw), dtype=np.uint8).reshape(h, w + 1)
    assert not rows[:, 0].any()
    return rows[:, 1:]


def test_a_full_scale_sine_on_a_bin_reads_zero_db():
    power = b.power_spectrogram(tone(1000, 1.0))
    assert 10 * math.log10(power[:, 64].mean()) == pytest.approx(0, abs=0.01)


def test_a_tone_lands_in_its_own_row_at_its_own_level():
    tile = b.hour_tile(b.power_spectrogram(tone(3000, 10 ** (-60 / 20))), RATE)
    assert tile.shape == (b.ROWS, b.HOUR_COLS)
    row = int(tile[:, 10].argmax())
    edges = b.row_edges()[::-1]
    assert edges[row + 1] - 32 <= 3000 <= edges[row] + 32
    level = b.DB_MIN + tile[row, 10] / 255 * (b.DB_MAX - b.DB_MIN)
    assert -66 < level <= -59.5


def test_the_axis_is_mel_between_its_limits():
    edges = b.row_edges()
    assert edges[0] == pytest.approx(50) and edges[-1] == pytest.approx(8000)
    assert np.ptp(np.diff(b.mel(edges))) < 1e-9


def test_sun_times_against_published_ones():
    # Greenwich, 20 March 2022 (equinox): sunrise 06:03, sunset 18:13 GMT in almanac tables.
    sun = b.solar_events(51.4779, 0.0, date(2022, 3, 20), 0)
    for name, published in (("sunrise", 6 * 60 + 3), ("sunset", 18 * 60 + 13)):
        h, m = map(int, sun[name].split(":"))
        assert abs(h * 60 + m - published) <= 2


def test_the_committed_record_matches_its_files():
    m = json.loads((b.OUT_DIR / "manifest.json").read_text())
    public = ROOT / "dashboard-next" / "public"
    assert [s["site_id"] for s in m["sites"]] == b.SITES
    for site in m["sites"]:
        pixels = png_pixels(public / site["image"].lstrip("/"))
        assert pixels.shape == (b.ROWS, 24 * b.HOUR_COLS)
        for hour in site["hours"]:
            path = public / hour["url_path"].lstrip("/")
            assert hashlib.sha256(path.read_bytes()).hexdigest() == hour["excerpt_sha256"]
            samples, rate, _ = b.read_wav(path)
            assert (rate, len(samples)) == (RATE, RATE * 10)
            assert b.rms_dbfs(samples) == hour["excerpt_rms_dbfs"]


def test_every_gallery_clip_has_its_picture():
    for path, data in b.clip_pictures().items():
        assert (ROOT / path).read_bytes() == data
