"""Calibrate an experimental cosine cutoff on preregistered development rows.

Uses only successful, already captured dense scores, never hybrid/BM25 or a
model endpoint. A separate validation set is reported once without tuning.
"""
from __future__ import annotations

import argparse
from bisect import bisect_left
from collections import Counter
import hashlib
import json
import math
from pathlib import Path


def load_rows(body, split):
    if body.get("mode") != "dense" or body.get("split") != split:
        raise ValueError(f"expected a dense {split} receipt")
    required = ("model", "model_revision", "scoring_config_sha256")
    config = tuple(body.get(k) for k in required)
    if not all(isinstance(value, str) and value for value in config):
        raise ValueError("missing immutable scoring configuration")
    if len(config[-1]) != 64 or any(c not in "0123456789abcdef" for c in config[-1]):
        raise ValueError("invalid scoring configuration hash")
    rows = body.get("rows")
    if not isinstance(rows, list) or not rows:
        raise ValueError("no recorded queries supplied")
    ids = set()
    for row in rows:
        case_id = row.get("case_id")
        if (not isinstance(case_id, str) or not case_id or case_id in ids
                or not isinstance(row.get("scenario_family"), str) or not row["scenario_family"]
                or row.get("language") not in {"en", "ar", "mixed_ar_en"}):
            raise ValueError("each row needs a unique case, a scenario family, and a language")
        ids.add(case_id)
        relevant = row.get("relevant_document_ids")
        if (not isinstance(relevant, list) or not all(isinstance(v, str) and v for v in relevant)
                or len(set(relevant)) != len(relevant)):
            raise ValueError("invalid expected source IDs")
        if row.get("status") not in {"completed", "failed"}:
            raise ValueError("status must be completed or failed")
        hits = row.get("hits")
        if not isinstance(hits, list) or (row["status"] == "failed" and hits):
            raise ValueError("hits must be a list and are absent for failures")
        doc_ids = set()
        for hit in hits:
            ident, score = hit.get("document_id"), hit.get("score")
            if (not isinstance(ident, str) or not ident or ident in doc_ids
                    or type(score) not in (int, float) or not -1 <= score <= 1
                    or not math.isfinite(score)):
                raise ValueError("invalid or duplicate cosine search hit")
            doc_ids.add(ident)
    return config, rows, ids, {row["scenario_family"] for row in rows}


def metrics(rows, threshold):
    counts = Counter()
    for row in rows:
        counts["attempted"] += 1
        if row["status"] == "failed":
            counts["failed"] += 1
            continue
        hits = {hit["document_id"] for hit in row["hits"] if hit["score"] >= threshold}
        gold = set(row["relevant_document_ids"])
        if gold:
            counts["answerable"] += 1
            counts["answerable_with_all_evidence"] += gold <= hits
        else:
            counts["no_answer"] += 1
            counts["clean_empty"] += not hits
    return {label: counts[label] for label in ("attempted", "failed", "answerable",
            "answerable_with_all_evidence", "no_answer", "clean_empty")}


def select(development, validation, min_retention):
    dev_config, dev_rows, dev_ids, dev_groups = load_rows(development, "development")
    val_config, val_rows, val_ids, val_groups = load_rows(validation, "validation")
    if dev_config != val_config:
        raise ValueError("scoring metadata differ across splits")
    if dev_ids & val_ids or dev_groups & val_groups:
        raise ValueError("development and validation share case IDs or scenario families")
    if not 0 < min_retention <= 1:
        raise ValueError("minimum evidence retention must be in (0,1]")
    baseline = metrics(dev_rows, -1)
    val_baseline = metrics(val_rows, -1)
    if not (baseline["answerable_with_all_evidence"] and baseline["no_answer"]
            and val_baseline["answerable"] and val_baseline["no_answer"]):
        raise ValueError("both splits need successful positive and negative observations, and development must retrieve complete evidence")
    positive_minimums, negative_maximums = [], []
    for row in dev_rows:
        if row["status"] != "completed":
            continue
        scores = {hit["document_id"]: hit["score"] for hit in row["hits"]}
        gold = set(row["relevant_document_ids"])
        if gold and gold <= scores.keys():
            positive_minimums.append(min(scores[doc] for doc in gold))
        elif not gold and scores:
            negative_maximums.append(max(scores.values()))
    positive_minimums.sort()
    negative_maximums.sort()
    thresholds = [-1.0, *{math.nextafter(s, math.inf) for s in negative_maximums if s < 1}]
    required = math.ceil(min_retention * baseline["answerable_with_all_evidence"])
    eligible = []
    for candidate in thresholds:
        full = len(positive_minimums) - bisect_left(positive_minimums, candidate)
        if full >= required:
            eligible.append((bisect_left(negative_maximums, candidate), full, -candidate))
    cutoff = -max(eligible)[2]
    dev = metrics(dev_rows, cutoff)
    validation_metrics = metrics(val_rows, cutoff)
    return {
        "method": "development_only_maximum_empty_controls_with_evidence_constraint",
        "candidate_cosine_cutoff": cutoff, "minimum_complete_evidence_retention": min_retention,
        "model": dev_config[0], "model_revision": dev_config[1], "scoring_config_sha256": dev_config[2],
        "development": {"no_cutoff": baseline, "selected_cutoff": dev},
        "validation": {"no_cutoff": val_baseline, "selected_cutoff": validation_metrics},
        "validation_by_language": {
            lang: metrics([row for row in val_rows if row["language"] == lang], cutoff)
            for lang in sorted({row["language"] for row in val_rows})
        },
        "scope": "top-k captured dense scores only; no held-out queries, deployment cutoff, or generation-abstention claim",
    }


def main():
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--development", type=Path, required=True)
    ap.add_argument("--validation", type=Path, required=True)
    ap.add_argument("--minimum-retention", type=float, required=True, help="choose before looking at validation results")
    ap.add_argument("--output", type=Path, required=True)
    args = ap.parse_args()
    dev, val = args.development.read_bytes(), args.validation.read_bytes()
    report = select(json.loads(dev), json.loads(val), args.minimum_retention)
    report["input_sha256"] = {name: hashlib.sha256(raw).hexdigest()
                              for name, raw in (("development", dev), ("validation", val))}
    args.output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")


if __name__ == "__main__":
    main()
