#!/usr/bin/env python3
"""
Retraining trial: healthy against degraded, tested on countries left out (quick task 261216-a7o).

The design and the pass rule are in the task's PLAN.md, committed before any model was fitted.
Nothing here calls AWS or changes the served model.

    trial_marrs_retrain.py fetch      --work <dir>
    trial_marrs_retrain.py embed      --work <dir> --model-dir <SavedModel dir>
    trial_marrs_retrain.py seychelles --work <dir> --model-dir <dir> --zip original_sound_recordings.zip
    trial_marrs_retrain.py evaluate   --work <dir> --out <results.json>
    trial_marrs_retrain.py final      --work <dir> --out <final.json>      (only after a pass)
"""

import argparse
import collections
import concurrent.futures
import json
import pathlib
import random
import sys
import time
import zipfile

import numpy as np

sys.path.insert(0, str(pathlib.Path(__file__).resolve().parent))
import pilot_seychelles as pilot  # noqa: E402  (also puts scripts/ and lambdas/ on the path)
import reef_audio  # noqa: E402

SEED = 20261216
CLIPS_PER_HOUR = 4
MATCHED_RATE = 16000
COUNTRIES = {"ind": "Indonesia", "aus": "Australia", "ken": "Kenya", "mal": "Maldives", "mex": "Mexico"}
ALPHAS = (0.01, 0.1, 1.0, 10.0)
BOOTSTRAPS = 10000
PERMUTATIONS = 2000
SERVED_TRAINING_SITES = {"ind_D2", "ind_D3", "ind_H4", "ind_N1", "ken_H1"}


# ---- audio -----------------------------------------------------------------

def choose_clips(names, site):
    """96 names: CLIPS_PER_HOUR per file-name hour on random days, without the first and last date."""
    from extract_marrs_excerpts import parse_timestamp

    stamped = [(n, parse_timestamp(pathlib.PurePosixPath(n).name)) for n in names]
    stamped = [(n, t[2]) for n, t in stamped if t]
    dates = sorted({t.date() for _, t in stamped})
    if len(dates) > 4:
        stamped = [(n, t) for n, t in stamped if dates[0] < t.date() < dates[-1]]
    rng = random.Random(f"{SEED}:{site}")
    by_hour = collections.defaultdict(list)
    for n, t in sorted(stamped):
        by_hour[t.hour].append(n)
    chosen = []
    for hour in range(24):
        pool = by_hour[hour]
        chosen += rng.sample(pool, min(CLIPS_PER_HOUR, len(pool)))
    short = 24 * CLIPS_PER_HOUR - len(chosen)
    if short > 0:
        rest = sorted(set(n for n, _ in stamped) - set(chosen))
        chosen += rng.sample(rest, min(short, len(rest)))
    return sorted(chosen)


def fetch(args) -> int:
    import download_marrs_samples as marrs
    from extract_marrs_excerpts import build_figshare_lookup, list_figshare_files

    def attempt(fn, *a):
        for wait in (2, 5, 15, 40, 90, None):
            try:
                return fn(*a)
            except Exception as exc:  # network errors only differ in type between layers
                if wait is None:
                    raise
                print(f"  retry after {type(exc).__name__}", flush=True)
                time.sleep(wait)

    lookup = build_figshare_lookup(attempt(list_figshare_files))
    for site in sorted(lookup):
        folder = args.work / "audio" / site
        if (folder / ".done").exists():
            continue
        folder.mkdir(parents=True, exist_ok=True)
        info = lookup[site]
        entries = attempt(marrs.get_zip_central_directory, info["download_url"], info["size"])
        by_name = {(e.get("filename") or e.get("name")): e for e in entries}
        wavs = [n for n in by_name if n.lower().endswith(".wav") and "__MACOSX" not in n]
        chosen = choose_clips(wavs, site)

        def one(name):
            target = folder / pathlib.PurePosixPath(name).name
            if not target.exists():
                data = attempt(marrs.download_file_from_zip, info["download_url"], by_name[name])
                target.with_suffix(".part").write_bytes(data)
                target.with_suffix(".part").rename(target)

        with concurrent.futures.ThreadPoolExecutor(4) as pool:
            list(pool.map(one, chosen))
        (folder / ".done").write_text(json.dumps({"available": len(wavs), "chosen": len(chosen)}))
        print(f"{site}: {len(chosen)} of {len(wavs)} clips", flush=True)
    (args.work / "audio" / ".all").write_text("ok")
    return 0


class BatchedSurfPerch(pilot.SurfPerch):
    """The same pinned model with all windows of a clip in one call."""

    def __call__(self, windows):
        out = self._fn(self._tf.constant(np.asarray(windows), dtype=self._tf.float32))
        return np.array(out["embedding"], dtype=np.float32).reshape(len(windows), pilot.EMBEDDING_DIM)


def embed(args) -> int:
    surfperch = BatchedSurfPerch(args.model_dir)
    target = args.work / "embeddings"
    target.mkdir(parents=True, exist_ok=True)
    while True:
        ready = [p.parent.name for p in (args.work / "audio").glob("*/.done")]
        todo = sorted(s for s in ready if not (target / f"{s}.npz").exists())
        if not todo:
            if (args.work / "audio" / ".all").exists():
                break
            time.sleep(5)
            continue
        site, names, rows, skipped = todo[0], [], [], 0
        for path in sorted((args.work / "audio" / todo[0]).glob("*.[wW][aA][vV]")):
            try:
                prepared = reef_audio.audio_to_windows(path.read_bytes())
            except reef_audio.ReefAudioError:
                skipped += 1
                continue
            names.append(path.name)
            rows.append(surfperch(prepared.windows))
        np.savez(target / f"{site}.npz", names=np.array(names), counts=np.array([len(r) for r in rows]), windows=np.concatenate(rows))
        print(f"{site}: {len(names)} clips embedded, {skipped} unreadable", flush=True)
    return 0


def matched_wav(data: bytes) -> bytes:
    decoded = reef_audio.decode_wav(data)
    mono = reef_audio.mix_to_mono(decoded.samples)
    return reef_audio.pcm16_wav_bytes(reef_audio.resample_poly(mono, decoded.sample_rate, MATCHED_RATE), MATCHED_RATE)


def seychelles(args) -> int:
    surfperch = BatchedSurfPerch(args.model_dir)
    folder = args.work / "seychelles"
    folder.mkdir(parents=True, exist_ok=True)
    meta, rows, first = [], [], 0
    with zipfile.ZipFile(args.zip) as z:
        for name in sorted(n for n in z.namelist() if pilot.NAME.search(n) and "__MACOSX" not in n):
            site, phase, moth, day, hour, clip = pilot.NAME.search(name).groups()
            embeddings = surfperch(reef_audio.audio_to_windows(matched_wav(z.read(name))).windows)
            meta.append({"file": name.rsplit("/", 1)[1], "site": pilot.SITES[site.lower()], "phase": pilot.PHASES[phase.lower()],
                         "recorder": moth.lower(), "day": day.lower(), "hour": hour, "clip": clip, "first_row": first, "windows": len(embeddings)})
            first += len(embeddings)
            rows.append(embeddings)
    np.concatenate(rows).astype("<f4").tofile(folder / "embeddings.f32")
    (folder / "recordings.json").write_text(json.dumps(meta))
    print(f"OK: {len(meta)} Seychelles clips embedded in the matched sound range")
    return 0


# ---- model -----------------------------------------------------------------

def clip_vectors(windows, counts):
    unit = pilot.unit(windows.astype(np.float64))
    edges = np.concatenate([[0], np.cumsum(counts)])
    return np.array([unit[a:b].mean(axis=0) for a, b in zip(edges[:-1], edges[1:])])


def hat(train, test, alpha):
    """Matrix that turns centred training labels into test scores; it does not depend on the labels."""
    mean = train.mean(axis=0)
    a, b = train - mean, test - mean
    gram = a.T @ a
    gram[np.diag_indices_from(gram)] += alpha * np.trace(gram) / len(gram)
    return b @ np.linalg.solve(gram, a.T)


def site_balanced(correct, site_index, site_label):
    """Mean over the two classes of the mean over sites of the share of correct clips. Columns are repeats."""
    per_site = np.array([correct[site_index == s].mean(axis=0) for s in range(len(site_label))])
    if site_label.ndim == 1:
        return 0.5 * (per_site[site_label > 0].mean(axis=0) + per_site[site_label < 0].mean(axis=0))
    up = site_label > 0
    return 0.5 * ((per_site * up).sum(0) / up.sum(0) + (per_site * ~up).sum(0) / (~up).sum(0))


class LeaveCountryOut:
    """The whole procedure with the label-free algebra done once, so permutations repeat all of it."""

    def __init__(self, X, site_index, site_country):
        self.site_index, self.site_country = site_index, site_country
        self.countries = sorted(set(site_country))
        self.clip_country = site_country[site_index]
        self.folds = []
        for held in self.countries:
            test, train = self.clip_country == held, self.clip_country != held
            inner = []
            for c in (c for c in self.countries if c != held):
                fit, check = train & (self.clip_country != c), self.clip_country == c
                inner.append((fit, check, [hat(X[fit], X[check], a) for a in ALPHAS]))
            self.folds.append((held, train, test, [hat(X[train], X[test], a) for a in ALPHAS], inner))

    @staticmethod
    def _scores(matrix, y):
        centre = y.mean(axis=0)
        return matrix @ (y - centre) + centre

    def run(self, site_label):
        """site_label: (sites, repeats) of +1 or -1. Returns clip scores and the chosen penalty index per fold."""
        y = site_label[self.site_index].astype(np.float64)
        scores, chosen = np.zeros_like(y), {}
        repeats = np.arange(y.shape[1])
        for held, train, test, outer, inner in self.folds:
            quality = np.zeros((len(ALPHAS), y.shape[1]))
            for fit, check, matrices in inner:
                members = np.unique(self.site_index[check])
                local = np.searchsorted(members, self.site_index[check])
                for k, matrix in enumerate(matrices):
                    correct = (self._scores(matrix, y[fit]) > 0) == (y[check] > 0)
                    quality[k] += site_balanced(correct, local, site_label[members])
            best = len(ALPHAS) - 1 - np.argmax(quality[::-1], axis=0)  # a tie takes the larger penalty
            candidates = np.array([self._scores(matrix, y[train]) for matrix in outer])
            scores[test] = candidates[best, :, repeats].T
            chosen[held] = best
        return scores, chosen


def load(work):
    X, site_index, hours, sites = [], [], [], []
    for path in sorted((work / "embeddings").glob("*.npz")):
        data = np.load(path)
        X.append(clip_vectors(data["windows"], data["counts"]))
        site_index += [len(sites)] * len(data["names"])
        hours += [int(str(n).rsplit("_", 1)[1][:2]) for n in data["names"]]
        sites.append(path.stem)
    return np.concatenate(X), np.array(site_index), np.array(hours), np.array(sites)


def served_labels(windows, counts):
    handler, _, model = pilot.classifier()
    P = handler.classify_windows(windows, model)
    edges = np.concatenate([[0], np.cumsum(counts)])
    return [handler.aggregate_classification(P[a:b], model)["label"] for a, b in zip(edges[:-1], edges[1:])]


def evaluate(args) -> int:
    X_all, index_all, hours_all, sites_all = load(args.work)
    if len(sites_all) != 45:
        raise SystemExit(f"FAIL {len(sites_all)} of 45 sites are embedded")
    kind = np.array([s.split("_")[1][0] for s in sites_all])
    country = np.array([COUNTRIES[s.split("_")[0]] for s in sites_all])
    scored = np.flatnonzero(np.isin(kind, ["H", "D"]))
    keep = np.isin(index_all, scored)
    X, hours = X_all[keep], hours_all[keep]
    index = np.searchsorted(scored, index_all[keep])
    sites, places = sites_all[scored], country[scored]
    label = np.where(kind[scored] == "H", 1, -1)

    trial = LeaveCountryOut(X, index, places)
    scores, chosen = trial.run(label[:, None])
    scores = scores[:, 0]
    correct = (scores > 0) == (label[index] > 0)
    point = float(site_balanced(correct, index, label))
    per_site = np.array([correct[index == s].mean() for s in range(len(sites))])
    rng = np.random.default_rng(SEED)
    groups = [np.flatnonzero((places == c) & (label == v)) for c in trial.countries for v in (1, -1)]
    boots = []
    for _ in range(BOOTSTRAPS):
        pick = np.concatenate([rng.choice(g, len(g)) for g in groups])
        boots.append(0.5 * (per_site[pick][label[pick] > 0].mean() + per_site[pick][label[pick] < 0].mean()))
    low, high = (float(v) for v in np.percentile(boots, [2.5, 97.5]))

    null = []
    for start in range(0, PERMUTATIONS, 100):
        shuffled = np.tile(label[:, None], (1, min(100, PERMUTATIONS - start)))
        for j in range(shuffled.shape[1]):
            for c in trial.countries:
                members = np.flatnonzero(places == c)
                shuffled[members, j] = rng.permutation(label[members])
        s, _ = trial.run(shuffled)
        null.append(site_balanced((s > 0) == (shuffled[index] > 0), index, shuffled))
    null = np.concatenate(null)
    p_value = float((1 + (null >= point).sum()) / (1 + len(null)))

    def by_country(hit):
        out = {}
        for c in trial.countries:
            m = np.flatnonzero(places == c)
            share = np.array([hit[index == s].mean() for s in m])
            out[c] = float(0.5 * (share[label[m] > 0].mean() + share[label[m] < 0].mean()))
        return out

    countries = by_country(correct)
    checks = {"at_least_0.65": point >= 0.65, "interval_above_0.5": low > 0.5, "p_below_0.05": p_value < 0.05,
              "four_countries_above_0.5": sum(v > 0.5 for v in countries.values()) >= 4}

    centred = X - np.array([X[places[index] == c].mean(axis=0) for c in trial.countries])[np.searchsorted(trial.countries, places[index])]
    local_scores, _ = LeaveCountryOut(centred, index, places).run(label[:, None])
    local_correct = (local_scores[:, 0] > 0) == (label[index] > 0)

    served_hit, served_called = np.zeros(len(index), dtype=bool), collections.Counter()
    for s, name in enumerate(sites):
        data = np.load(args.work / "embeddings" / f"{name}.npz")
        called = served_labels(data["windows"], data["counts"])
        served_called.update(called)
        served_hit[index == s] = np.array(called) == ("healthy" if label[s] > 0 else "degraded")
    unseen = np.array([s not in SERVED_TRAINING_SITES for s in sites])
    served_share = np.array([served_hit[index == s].mean() for s in range(len(sites))])

    restored = {}
    for s in np.flatnonzero(np.isin(kind, ["N", "R"])):
        train = places[index] != country[s]
        alpha = ALPHAS[int(chosen[country[s]][0])]
        y = label[index][train].astype(float)
        value = hat(X[train], X_all[index_all == s], alpha) @ (y - y.mean()) + y.mean()
        restored[str(sites_all[s])] = float((value > 0).mean())

    result = {
        "sites_scored": len(sites), "clips_scored": int(len(index)), "clips_embedded": int(len(index_all)),
        "primary": {"balanced_accuracy": point, "ci_low": low, "ci_high": high, "p_value": p_value,
                    "permutation_mean": float(null.mean()), "permutation_p95": float(np.percentile(null, 95)),
                    "by_country": countries, "checks": checks, "verdict": "pass" if all(checks.values()) else "fail"},
        "penalty_chosen": {c: ALPHAS[int(v[0])] for c, v in chosen.items()},
        "share_correct_by_site": {str(s): float(v) for s, v in zip(sites, per_site)},
        "sites_mostly_correct": int((per_site > 0.5).sum()),
        "recall": {"healthy": float(per_site[label > 0].mean()), "degraded": float(per_site[label < 0].mean())},
        "by_hour_of_file_name": {str(h): float(0.5 * (correct[(hours == h) & (label[index] > 0)].mean() + correct[(hours == h) & (label[index] < 0)].mean())) for h in range(24)},
        "restored_sites_share_called_healthy": restored,
        "with_country_average_removed": {"balanced_accuracy": float(site_balanced(local_correct, index, label)), "by_country": by_country(local_correct)},
        "served_model_on_unseen_sites": {"sites": int(unseen.sum()), "calls_all_sites": dict(served_called),
                                         "balanced_accuracy": float(0.5 * (served_share[unseen & (label > 0)].mean() + served_share[unseen & (label < 0)].mean()))},
    }
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0


def final(args) -> int:
    if json.loads((args.out.parent / "results.json").read_text())["primary"]["verdict"] != "pass":
        raise SystemExit("The primary test did not pass, so Seychelles stays unused (see PLAN.md).")
    X, index, _, sites = load(args.work)
    kind = np.array([s.split("_")[1][0] for s in sites])
    country = np.array([s.split("_")[0] for s in sites])
    keep = np.isin(kind[index], ["H", "D"])
    X, index = X[keep], index[keep]
    y = np.where(kind[index] == "H", 1.0, -1.0)
    quality = []
    for alpha in ALPHAS:
        parts = []
        for c in sorted(set(country)):
            test = country[index] == c
            s = hat(X[~test], X[test], alpha) @ (y[~test] - y[~test].mean()) + y[~test].mean()
            members = np.unique(index[test])
            parts.append(float(site_balanced((s > 0) == (y[test] > 0), np.searchsorted(members, index[test]), np.where(kind[members] == "H", 1, -1))))
        quality.append(np.mean(parts))
    alpha = ALPHAS[len(ALPHAS) - 1 - int(np.argmax(quality[::-1]))]
    meta = json.loads((args.work / "seychelles" / "recordings.json").read_text())
    S = clip_vectors(np.fromfile(args.work / "seychelles" / "embeddings.f32", dtype="<f4").reshape(-1, pilot.EMBEDDING_DIM), [r["windows"] for r in meta])
    score = hat(X, S, alpha) @ (y - y.mean()) + y.mean()
    reef = np.array([r["site"] for r in meta])
    called = {r: float((score[reef == r] > 0).mean()) for r in ("healthy", "outplant", "degraded")}
    result = {"penalty": alpha, "share_called_healthy": called, "recall": {"healthy": called["healthy"], "degraded": 1 - called["degraded"]},
              "verdict": "pass" if called["healthy"] > 0.5 and called["degraded"] < 0.5 else "fail"}
    args.out.write_text(json.dumps(result, indent=2) + "\n", encoding="utf-8")
    print(json.dumps(result, indent=2))
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = parser.add_subparsers(dest="command", required=True)
    for fn, options in ((fetch, ("work",)), (embed, ("work", "model-dir")), (seychelles, ("work", "model-dir", "zip")),
                        (evaluate, ("work", "out")), (final, ("work", "out"))):
        p = sub.add_parser(fn.__name__)
        for option in options:
            p.add_argument(f"--{option}", type=pathlib.Path, required=True)
        p.set_defaults(run=fn)
    args = parser.parse_args()
    return args.run(args)


if __name__ == "__main__":
    sys.exit(main())
