"""Independent float64 reference for the Inspector's "Nearest sites" list (plan 06-10).

The app ranks nearest sites in JavaScript (dashboard-next/src/features/explore/nearest.ts). This script
computes the same thing a second way, with numpy in float64, for every embedded site, and writes the
top five to nearest-reference.json. The unit test explore-nearest.test.ts compares the app's ranking
with that file. Never edit the JSON to make the code pass: if the two disagree, the code is wrong.

Run from the repository root:

    py -3.12 dashboard-next/tests/fixtures/nearest-reference.py

It reads contracts/bucket/contract/v1.json (the manifest) and the embeddings file it names
(contracts/bucket/v1/embeddings.f32, float32 little-endian, count x dim), refuses to continue unless the
file's sha256, byte length and row count match the manifest, then for each site takes the five other sites
with the highest cosine similarity (descending, ties by site_id ascending). Regenerating must leave
nearest-reference.json unchanged (git diff --exit-code).
"""

import hashlib
import json
import sys
from pathlib import Path

import numpy as np

REPO_ROOT = Path(__file__).resolve().parents[3]
MANIFEST = REPO_ROOT / "contracts" / "bucket" / "contract" / "v1.json"
BUCKET = REPO_ROOT / "contracts" / "bucket"
OUTPUT = Path(__file__).resolve().with_name("nearest-reference.json")
TOP = 5


def main() -> int:
    manifest = json.loads(MANIFEST.read_text(encoding="utf-8"))
    entry = manifest["artifacts"]["embeddings"]
    path = BUCKET / entry["uri"]
    raw = path.read_bytes()

    digest = hashlib.sha256(raw).hexdigest()
    if digest != entry["sha256"]:
        print(f"sha256 mismatch for {path}: {digest} != {entry['sha256']}", file=sys.stderr)
        return 1
    count, dim = entry["count"], entry["dim"]
    if len(raw) != entry["bytes"] or len(raw) != count * dim * 4:
        print(f"size mismatch for {path}: {len(raw)} bytes", file=sys.stderr)
        return 1
    ids = entry["row_site_ids"]
    if len(ids) != count or len(set(ids)) != count:
        print("row_site_ids does not list count unique sites", file=sys.stderr)
        return 1

    matrix = np.fromfile(path, dtype="<f4").reshape(count, dim).astype(np.float64)
    norms = np.sqrt((matrix * matrix).sum(axis=1))
    similarity = (matrix @ matrix.T) / np.outer(norms, norms)

    top5 = {}
    for row, site_id in enumerate(ids):
        candidates = [other for other in range(count) if other != row]
        # Similarity descending, then site_id ascending (code-point order, like the JavaScript sort).
        candidates.sort(key=lambda other: (-similarity[row, other], ids[other]))
        top5[site_id] = [ids[other] for other in candidates[:TOP]]

    document = {
        "generated_by": "dashboard-next/tests/fixtures/nearest-reference.py",
        "manifest": "contracts/bucket/contract/v1.json",
        "embeddings_sha256": digest,
        "count": count,
        "dim": dim,
        "top5": top5,
    }
    OUTPUT.write_text(json.dumps(document, indent=2, sort_keys=True) + "\n", encoding="utf-8", newline="\n")
    print(f"wrote {OUTPUT} ({count} sites)")
    return 0


if __name__ == "__main__":
    sys.exit(main())
