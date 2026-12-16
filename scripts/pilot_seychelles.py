#!/usr/bin/env python3
"""
Held-out pilot: the served classifier on Cousin Island, Seychelles (quick task 261216-0x5).

Croasdale et al. 2026, https://doi.org/10.5281/zenodo.18631770, CC BY 4.0. The test plan and the
meaning of each outcome were fixed in the task's PLAN.md before this script was run on the data.
Nothing is trained or tuned here, and nothing calls AWS.

The recordings are read straight from the downloaded zip, go through lambdas/shared/reef_audio.py,
are embedded with the pinned SurfPerch SavedModel on this machine, and are classified with the
served weights by the classifier's own functions.

    python3.12 scripts/pilot_seychelles.py parity --model-dir <SavedModel dir>
    python3.12 scripts/pilot_seychelles.py embed  --model-dir <dir> --zip original_sound_recordings.zip --work <dir>
    python3.12 scripts/pilot_seychelles.py score  --work <dir> --out <results.json>

Needs tensorflow and boto3 (the classifier module imports boto3; no client call is made).
"""

import argparse
import hashlib
import json
import os
import pathlib
import re
import sys
import zipfile

import numpy as np

REPO_ROOT = pathlib.Path(__file__).resolve().parent.parent
for _p in ("scripts", "lambdas/shared", "lambdas/classifier"):
    sys.path.insert(0, str(REPO_ROOT / _p))
os.environ.setdefault("AWS_DEFAULT_REGION", "us-east-1")

import reef_audio  # noqa: E402

FIXTURES = REPO_ROOT / "lambdas" / "preprocessor" / "tests" / "fixtures"
CONTRACT_MANIFEST = REPO_ROOT / "contracts" / "bucket" / "contract" / "v3.json"
SITES = {"he": "healthy", "de": "degraded", "os": "outplant"}
PHASES = {"nm": "new_moon", "fq": "first_quarter", "fm": "full_moon", "lq": "last_quarter"}
NAME = re.compile(r"(he|de|os)_(nm|fq|fm|lq)_(one|two)_(\d+[a-z]+)_(06|12|18|24)h_(\d\d)\.wav$", re.IGNORECASE)
PARITY_COSINE_MIN = 0.9999
EMBEDDING_DIM = 1280
SEED = 20261216
BOOTSTRAPS = 10000


class SurfPerch:
    """The pinned SavedModel, called one window at a time exactly as the inference container does."""

    def __init__(self, model_dir: pathlib.Path):
        for rel, expected in reef_audio.SAVED_MODEL_SHA256.items():
            if hashlib.sha256((model_dir / rel).read_bytes()).hexdigest() != expected:
                raise SystemExit(f"FAIL {rel} is not the pinned SurfPerch file")
        import tensorflow as tf

        self._tf = tf
        self._model = tf.saved_model.load(str(model_dir))
        self._fn = self._model.signatures["serving_default"]

    def __call__(self, windows: np.ndarray) -> np.ndarray:
        rows = []
        for window in windows:
            out = self._fn(self._tf.constant(window.reshape(1, -1), dtype=self._tf.float32))
            value = next((out[k] for k in ("embeddings", "embedding", "output", "output_0") if k in out), None)
            if value is None:
                value = list(out.values())[0]
            rows.append(np.array(value).flatten()[:EMBEDDING_DIM])
        return np.asarray(rows, dtype=np.float32)


def classifier():
    import handler
    import reef_reference

    model = reef_reference.load_served_model()
    return handler, reef_reference, model


def parity(args) -> int:
    from surfperch_client import compare_embeddings

    doc = json.loads((FIXTURES / "excerpt_embeddings.json").read_text(encoding="utf-8"))
    recorded = np.fromfile(FIXTURES / "excerpt_embeddings.f32", dtype="<f4").reshape(doc["count"], doc["dim"])
    surfperch = SurfPerch(args.model_dir)
    local = np.zeros_like(recorded)
    for excerpt in doc["excerpts"]:
        data = (REPO_ROOT / doc["excerpts_dir"] / excerpt["path"]).read_bytes()
        rows = surfperch(reef_audio.audio_to_windows(data).windows)
        for window in excerpt["windows"]:
            local[window["row"]] = rows[window["index"]]
    result = compare_embeddings(recorded, local)
    handler, _, model = classifier()
    before, after = (handler.classify_windows(x, model) for x in (recorded, local))
    changed = int((before.argmax(axis=1) != after.argmax(axis=1)).sum())
    ok = result["min_cosine"] >= PARITY_COSINE_MIN and changed == 0
    print(json.dumps({
        "windows": int(doc["count"]), "min_cosine": result["min_cosine"], "max_abs_diff": result["max_abs_diff"],
        "meets_live_bounds": result["ok"], "max_probability_change": float(np.abs(before - after).max()),
        "predicted_classes_changed": changed, "parity_gate": "pass" if ok else "FAIL",
    }, indent=2))
    return 0 if ok else 1


def embed(args) -> int:
    args.work.mkdir(parents=True, exist_ok=True)
    surfperch = SurfPerch(args.model_dir)
    meta, rows = [], []
    with zipfile.ZipFile(args.zip) as z:
        names = sorted(n for n in z.namelist() if NAME.search(n) and "__MACOSX" not in n)
        print(f"{len(names)} recordings", flush=True)
        for i, name in enumerate(names):
            site, phase, moth, day, hour, clip = NAME.search(name).groups()
            prepared = reef_audio.audio_to_windows(z.read(name))
            embeddings = surfperch(prepared.windows)
            meta.append({
                "file": name.rsplit("/", 1)[1], "site": SITES[site.lower()], "phase": PHASES[phase.lower()],
                "recorder": moth.lower(), "day": day.lower(), "hour": hour, "clip": clip,
                "first_row": len(rows), "windows": len(embeddings),
            })
            rows.extend(embeddings)
            if (i + 1) % 48 == 0:
                print(f"{i + 1}/{len(names)}", flush=True)
    matrix = np.asarray(rows, dtype="<f4")
    matrix.tofile(args.work / "embeddings.f32")
    (args.work / "recordings.json").write_text(json.dumps(meta), encoding="utf-8")
    print(f"OK: {matrix.shape[0]} windows embedded")
    return 0


def balanced(truth: np.ndarray, predicted: np.ndarray) -> float:
    return float(np.mean([(predicted[truth == c] == c).mean() for c in ("healthy", "degraded")]))


def auc(positive: np.ndarray, negative: np.ndarray) -> float:
    diff = positive[:, None] - negative[None, :]
    return float((diff > 0).mean() + 0.5 * (diff == 0).mean())


def unit(a: np.ndarray) -> np.ndarray:
    return a / np.linalg.norm(a, axis=-1, keepdims=True)


def score(args) -> int:
    meta = json.loads((args.work / "recordings.json").read_text(encoding="utf-8"))
    E = np.fromfile(args.work / "embeddings.f32", dtype="<f4").reshape(-1, EMBEDDING_DIM)
    handler, reef_reference, model = classifier()
    classes = handler.class_names(model)
    P = handler.classify_windows(E, model)
    reference = reef_reference.load_reference_set(str(CONTRACT_MANIFEST))
    ood = reef_reference.load_ood_reference(str(CONTRACT_MANIFEST))
    outside = np.array([s == "outside" for s in handler.build_ood_block(E, ood)["windows"]["status"]])
    similarity = handler.window_similarities(E, reference)

    for r in meta:
        sl = slice(r["first_row"], r["first_row"] + r["windows"])
        r["probabilities"] = {c: float(v) for c, v in zip(classes, P[sl].mean(axis=0))}
        r["predicted"] = handler.aggregate_classification(P[sl], model)["label"]
        r["windows_outside"] = int(outside[sl].sum())
        r["nearest_site"] = reference.row_site_ids[int(similarity[sl].mean(axis=0).argmax())]
        r["_mean"] = unit(E[sl].mean(axis=0))

    def pick(**where):
        return [r for r in meta if all(r[k] == v for k, v in where.items())]

    def counts(rs, key):
        values = [r[key] for r in rs]
        return dict(sorted(((v, values.count(v)) for v in set(values)), key=lambda kv: -kv[1]))

    scored = [r for r in meta if r["site"] in ("healthy", "degraded")]
    truth = np.array([r["site"] for r in scored])
    predicted = np.array([r["predicted"] for r in scored])
    rng = np.random.default_rng(SEED)
    blocks = {s: [np.array([i for i, r in enumerate(scored) if r["site"] == s and r["phase"] == p]) for p in PHASES.values()]
              for s in ("healthy", "degraded")}
    boots = []
    for _ in range(BOOTSTRAPS):
        idx = np.concatenate([blocks[s][j] for s in blocks for j in rng.integers(0, len(blocks[s]), len(blocks[s]))])
        boots.append(balanced(truth[idx], predicted[idx]))
    low, high = (float(v) for v in np.percentile(boots, [2.5, 97.5]))
    verdict = "transfers" if low > 0.5 else "systematically wrong" if high < 0.5 else "no evidence it transfers"
    margin = lambda rs: np.array([r["probabilities"]["healthy"] - r["probabilities"]["degraded"] for r in rs])  # noqa: E731

    within = []
    for phase in PHASES.values():
        train = [r for r in scored if r["phase"] != phase]
        centroid = {s: unit(np.mean([r["_mean"] for r in train if r["site"] == s], axis=0)) for s in ("healthy", "degraded")}
        test = [r for r in scored if r["phase"] == phase]
        guess = np.array([max(centroid, key=lambda s: float(r["_mean"] @ centroid[s])) for r in test])
        within.append({"held_out_phase": phase, "balanced_accuracy": balanced(np.array([r["site"] for r in test]), guess)})

    result = {
        "dataset": "10.5281/zenodo.18631770", "model_version": model.version,
        "preprocessing_spec_version": reef_audio.SPEC_VERSION, "recordings": len(meta), "windows": int(E.shape[0]),
        "primary": {
            "recordings": len(scored), "balanced_accuracy": balanced(truth, predicted), "ci_low": low, "ci_high": high,
            "verdict": verdict, "recall": {s: float((predicted[truth == s] == s).mean()) for s in ("healthy", "degraded")},
        },
        "predictions": {s: counts(pick(site=s), "predicted") for s in SITES.values()},
        "mean_probabilities": {s: {c: float(np.mean([r["probabilities"][c] for r in pick(site=s)])) for c in classes} for s in SITES.values()},
        "auc_healthy_vs_degraded": auc(margin(pick(site="healthy")), margin(pick(site="degraded"))),
        "by_hour": {h: balanced(np.array([r["site"] for r in scored if r["hour"] == h]), np.array([r["predicted"] for r in scored if r["hour"] == h])) for h in ("06", "12", "18", "24")},
        "by_recorder": {m: balanced(np.array([r["site"] for r in scored if r["recorder"] == m]), np.array([r["predicted"] for r in scored if r["recorder"] == m])) for m in ("one", "two")},
        "outside_training_share": {s: sum(r["windows_outside"] for r in pick(site=s)) / sum(r["windows"] for r in pick(site=s)) for s in SITES.values()},
        "nearest_site": {s: dict(list(counts(pick(site=s), "nearest_site").items())[:5]) for s in SITES.values()},
        "embeddings_within_dataset": {"method": "nearest centroid, one moon phase held out", "folds": within,
                                      "mean_balanced_accuracy": float(np.mean([f["balanced_accuracy"] for f in within]))},
    }
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    for name, fn, options in (("parity", parity, ("model-dir",)), ("embed", embed, ("model-dir", "zip", "work")), ("score", score, ("work", "out"))):
        p = sub.add_parser(name)
        for option in options:
            p.add_argument(f"--{option}", type=pathlib.Path, required=True)
        p.set_defaults(run=fn)
    args = parser.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
