"""
Contract v3: corrected positions for the four NOAA SanctSound sites, everything else reused.

Nothing here touches AWS or the network. The NOAA positions come from the committed
data/site-location-corrections.json, which records the provider metadata they were read from.
"""

import copy
import json
import math
import pathlib

import pytest

import build_contract
import contract_lib
from contract_lib import ContractError

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent.parent
BUCKET = REPO_ROOT / "contracts" / "bucket"
CORRECTED = {"sanctsound_fk01", "sanctsound_fk02", "sanctsound_fk03", "sanctsound_fk04"}


def _load(path):
    return json.loads(pathlib.Path(path).read_text(encoding="utf-8"))


def _sites(version):
    return {s["site_id"]: s for s in _load(BUCKET / f"v{version}" / "sites.json")["sites"]}


def _km(a, b):
    lat1, lon1, lat2, lon2 = map(math.radians, (a["latitude"], a["longitude"], b["latitude"], b["longitude"]))
    h = math.sin((lat2 - lat1) / 2) ** 2 + math.cos(lat1) * math.cos(lat2) * math.sin((lon2 - lon1) / 2) ** 2
    return 12742 * math.asin(math.sqrt(h))


@pytest.fixture(scope="module")
def corrections():
    return _load(build_contract.LOCATION_CORRECTIONS_PATH)


def test_v3_moves_only_the_four_sanctsound_sites(corrections):
    before, after = _sites(1), _sites(3)
    assert list(before) == list(after)
    assert {i for i in before if before[i] != after[i]} == CORRECTED == set(corrections["corrections"])
    for site_id in CORRECTED:
        changed = {k for k in before[site_id] if before[site_id][k] != after[site_id][k]}
        assert changed == {"latitude", "longitude"}
        fix = corrections["corrections"][site_id]
        assert (after[site_id]["latitude"], after[site_id]["longitude"]) == (fix["latitude"], fix["longitude"])


def test_corrected_sites_sit_on_the_reefs_they_are_named_after():
    # The Irma dataset recorded at two of the same named reefs, so it is an independent check.
    after = _sites(3)
    assert _km(after["sanctsound_fk01"], after["irma_western_dry_rocks"]) < 2
    assert _km(after["sanctsound_fk02"], after["irma_eastern_sambo"]) < 1


def test_v3_reuses_every_other_artifact_by_uri():
    v2, v3 = (_load(BUCKET / "contract" / f"v{n}.json") for n in (2, 3))
    own = {"sites", "stamp", "schemas"}
    assert set(v3["artifacts"]) == set(v2["artifacts"])
    for key in set(v2["artifacts"]) - own:
        assert v3["artifacts"][key] == v2["artifacts"][key], key
    assert v3["artifacts"]["sites"]["uri"] == "v3/sites.json"
    assert v3["coverage"] == v2["coverage"]
    assert v3["model_version"] == v2["model_version"]
    assert v3["dataset_version"] != v2["dataset_version"]
    assert v3["sources"]["location_corrections"]["path"] == "data/site-location-corrections.json"


def test_v3_matches_a_fresh_build():
    frozen_at = _load(BUCKET / "contract" / "v3.json")["frozen_at"]
    contracts_dir = pathlib.Path(contract_lib.CONTRACTS_DIR)
    for rel, data in build_contract.build_bundle_v3(frozen_at, contracts_dir).items():
        assert (contracts_dir / rel).read_bytes() == data, rel


def test_a_stale_or_unknown_correction_is_refused(corrections):
    sites = list(_sites(1).values())
    stale = copy.deepcopy(corrections)
    stale["corrections"]["sanctsound_fk01"]["previous"]["latitude"] += 0.1
    with pytest.raises(ContractError, match="previous"):
        build_contract.apply_location_corrections(sites, stale)
    unknown = copy.deepcopy(corrections)
    unknown["corrections"]["nowhere"] = unknown["corrections"].pop("sanctsound_fk01")
    with pytest.raises(ContractError, match="unknown site"):
        build_contract.apply_location_corrections(sites, unknown)
