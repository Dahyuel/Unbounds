"""Summarize paired trusted retrieval runs without model dependencies.

Inputs are screen_native_retrieval outputs or evaluate_relevance outputs.
Ranking metrics use successful answerable cases only. Empty results on
no-answer cases and failed requests are reported separately.
"""
from __future__ import annotations

import argparse
from collections import defaultdict
import csv
import hashlib
import json
import math
from pathlib import Path
import random

K_VALUES = (1, 5, 10)
BOOTSTRAP_REPLICATES = 5000
BOOTSTRAP_SEED = 20261204
METRICS = ("recall_at_1", "recall_at_5", "recall_at_10", "mrr_at_10", "ndcg_at_10")


def normalize_rows(run: dict) -> list[dict]:
    """Read evaluator flat rows or the legacy screen_native_retrieval schema."""
    if not isinstance(run, dict):
        raise ValueError("run must be a JSON object")
    if isinstance(run.get("predictions"), list):
        rows = []
        for row in run["predictions"]:
            if not isinstance(row, dict) or not {"case_id", "relevant_document_ids", "ranked_document_ids"} <= row.keys():
                raise ValueError("predictions require case_id, relevant_document_ids, ranked_document_ids")
            rows.append({
                "case_id": row["case_id"], "language": row.get("language", "unspecified"),
                "relevant_document_ids": row["relevant_document_ids"],
                "ranked_document_ids": row["ranked_document_ids"], "status": row.get("status", "completed"),
                "scenario_family": row.get("scenario_family"),
            })
    elif isinstance(run.get("by_language"), dict):
        rows = []
        for language, block in run["by_language"].items():
            if not isinstance(block, dict) or not isinstance(block.get("predictions"), list):
                raise ValueError("by_language entries require predictions")
            for row in block["predictions"]:
                if not isinstance(row, dict) or not isinstance(row.get("case_id"), str):
                    raise ValueError("legacy predictions require case_id")
                rank, ranked = row.get("relevant_rank"), row.get("ranked_top_10")
                if rank is not None and (type(rank) is not int or rank < 1):
                    raise ValueError("relevant_rank must be a positive integer or null")
                if not isinstance(ranked, list) or any(not isinstance(x, str) for x in ranked):
                    raise ValueError("legacy ranked_top_10 must be a list of IDs")
                relevant_id = f"__relevant_{row['case_id']}"
                ranks = list(ranked)
                # A recorded rank is more reliable than a possibly truncated top-10 list.
                if rank is not None and rank <= 10:
                    if len(ranks) >= rank:
                        ranks[rank - 1] = relevant_id
                    else:
                        ranks.extend([f"__padding_{i}" for i in range(rank - len(ranks) - 1)])
                        ranks.append(relevant_id)
                rows.append({
                    "case_id": row["case_id"], "language": language,
                    # rank=None means the trusted relevant document existed but was not retrieved.
                    "relevant_document_ids": [relevant_id], "ranked_document_ids": ranks[:10],
                    "status": "completed",
                })
    else:
        raise ValueError("run requires flat predictions or legacy by_language predictions")

    seen = set()
    for row in rows:
        case_id, language = row["case_id"], row["language"]
        relevant, ranked, status = row["relevant_document_ids"], row["ranked_document_ids"], row["status"]
        if not isinstance(case_id, str) or not case_id or case_id in seen:
            raise ValueError("case IDs must be nonempty and unique within each run")
        seen.add(case_id)
        if not isinstance(language, str) or not language:
            raise ValueError("language must be a nonempty string")
        if (not isinstance(relevant, list) or any(not isinstance(x, str) or not x for x in relevant)
                or len(set(relevant)) != len(relevant)):
            raise ValueError(f"{case_id}: invalid or duplicate relevant document IDs")
        if (not isinstance(ranked, list) or any(not isinstance(x, str) or not x for x in ranked)
                or len(set(ranked)) != len(ranked)):
            raise ValueError(f"{case_id}: invalid or duplicate ranked document IDs")
        family = row.get("scenario_family")
        if family is not None and (not isinstance(family, str) or not family.strip()):
            raise ValueError(f"{case_id}: invalid scenario family")
        if not isinstance(status, str) or status not in {"completed", "failed", "unavailable", "error"}:
            raise ValueError(f"{case_id}: unsupported status")
        # Retrieval abstention only. This is not generated-answer abstention.
        row["clean_no_answer"] = status == "completed" and not relevant and not ranked
    return rows


def row_scores(row: dict) -> dict[str, float]:
    relevant, ranked = set(row["relevant_document_ids"]), row["ranked_document_ids"]
    scores = {f"recall_at_{k}": len(relevant.intersection(ranked[:k])) / len(relevant) for k in K_VALUES}
    scores["mrr_at_10"] = next((1.0 / i for i, doc in enumerate(ranked[:10], 1) if doc in relevant), 0.0)
    ideal_count = min(len(relevant), 10)
    ideal = sum(1.0 / math.log2(i + 1) for i in range(1, ideal_count + 1))
    dcg = sum(1.0 / math.log2(i + 1) for i, doc in enumerate(ranked[:10], 1) if doc in relevant)
    scores["ndcg_at_10"] = dcg / ideal
    return scores


def _mean(rows: list[dict], metric: str) -> float | None:
    return sum(row_scores(row)[metric] for row in rows) / len(rows) if rows else None


def _percentile(values: list[float], percentile: float) -> float:
    position = (len(values) - 1) * percentile
    low, high = math.floor(position), math.ceil(position)
    if low == high:
        return values[low]
    fraction = position - low
    return values[low] * (1 - fraction) + values[high] * fraction


def _paired_difference(left: list[dict], right: list[dict], metric: str) -> dict:
    left_map = {r["case_id"]: r for r in left if r["status"] == "completed" and r["relevant_document_ids"]}
    right_map = {r["case_id"]: r for r in right if r["status"] == "completed" and r["relevant_document_ids"]}
    matched = sorted(left_map.keys() & right_map.keys())
    if not matched:
        return {"cases": 0, "families": 0, "mean_difference": None, "ci_95": None}
    diffs = [row_scores(right_map[c])[metric] - row_scores(left_map[c])[metric] for c in matched]
    mean = sum(diffs) / len(diffs)
    grouped = defaultdict(list)
    families = [left_map[c].get("scenario_family") for c in matched]
    if all(families):
        for family, delta in zip(families, diffs):
            grouped[family].append(delta)
    aggregates = [(sum(group), len(group)) for _, group in sorted(grouped.items())]
    if len(aggregates) < 2:
        ci = None  # Unknown grouping or a single family cannot support an uncertainty estimate.
    else:
        seed = int(hashlib.sha256((metric + "\0" + "\0".join(matched)).encode()).hexdigest()[:16], 16)
        rng = random.Random(seed ^ BOOTSTRAP_SEED)
        samples = []
        for _ in range(BOOTSTRAP_REPLICATES):
            draws = rng.choices(aggregates, k=len(aggregates))
            samples.append(sum(total for total, _ in draws) / sum(count for _, count in draws))
        samples.sort()
        ci = [_percentile(samples, 0.025), _percentile(samples, 0.975)]
    return {"cases": len(matched), "families": len(aggregates) if all(families) else None,
            "mean_difference": mean, "ci_95": ci}


def _summary(rows: list[dict]) -> dict:
    complete = [r for r in rows if r["status"] == "completed"]
    answerable = [r for r in complete if r["relevant_document_ids"]]
    negatives = [r for r in complete if not r["relevant_document_ids"]]
    clean = sum(not r["ranked_document_ids"] for r in negatives)
    return {
        "attempted_cases": len(rows), "completed_cases": len(complete),
        "failed_cases": len(rows) - len(complete),
        "answerable_completed_cases": len(answerable),
        "answerable_total_cases": sum(bool(r["relevant_document_ids"]) for r in rows),
        "no_answer_completed_cases": len(negatives),
        "no_answer_total_cases": sum(not r["relevant_document_ids"] for r in rows),
        "clean_empty_results_on_no_answer": clean,
        "clean_empty_rate_on_no_answer": clean / len(negatives) if negatives else None,
        "metrics_denominator": "completed answerable cases only; each case equally weighted",
        "metrics": {metric: _mean(answerable, metric) for metric in METRICS},
    }


def summarize(runs: list[tuple[str, list[dict]]]) -> dict:
    if not runs:
        raise ValueError("at least one run is required")
    names = [name for name, _ in runs]
    if len(set(names)) != len(names):
        raise ValueError("run names must be unique")
    indexed, summaries = {}, {}
    for name, rows in runs:
        indexed[name] = {r["case_id"]: r for r in rows}
        summaries[name] = {
            "overall": _summary(rows),
            "by_language": {lang: _summary([r for r in rows if r["language"] == lang])
                            for lang in sorted({r["language"] for r in rows})},
        }
    comparisons = {}
    for i, (left_name, left_rows) in enumerate(runs):
        for right_name, right_rows in runs[i + 1:]:
            left, right = indexed[left_name], indexed[right_name]
            shared = sorted(left.keys() & right.keys())
            mismatch = [c for c in shared if (left[c]["language"], set(left[c]["relevant_document_ids"]), left[c].get("scenario_family"))
                        != (right[c]["language"], set(right[c]["relevant_document_ids"]), right[c].get("scenario_family"))]
            if mismatch:
                raise ValueError(f"runs disagree on labels/language/grouping for cases: {mismatch[:5]}")
            languages = sorted({left[c]["language"] for c in shared})
            comparisons[f"{left_name} vs {right_name}"] = {
                "common_cases": len(shared), "only_in_left": len(left.keys() - right.keys()),
                "only_in_right": len(right.keys() - left.keys()),
                "paired_difference_direction": f"{right_name} minus {left_name}",
                "confidence_interval": "95% paired scenario-family bootstrap when grouping is known; descriptive only",
                "by_metric": {m: _paired_difference(left_rows, right_rows, m) for m in METRICS},
                "by_language": {lang: {m: _paired_difference(
                    [r for r in left_rows if r["language"] == lang],
                    [r for r in right_rows if r["language"] == lang], m) for m in METRICS}
                    for lang in languages},
            }
    return {"schema_version": 1, "runs": summaries, "paired_comparisons": comparisons,
            "limitations": [
                "Retrieval metrics are not security outcomes or generation quality.",
                "An empty retrieval rate on no-answer cases does not establish grounded generation or answer abstention.",
                "Failed requests are excluded from ranking denominators and reported separately, never counted as abstentions.",
                "Bootstrap resamples complete known scenario families, not variants independently. Unknown grouping or fewer than two families yields no interval.",
                "Legacy screen inputs have one relevant ID and top-ten ranks only; other rank cutoffs cannot be inferred.",
            ]}


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--run", action="append", required=True, metavar="NAME=PATH",
                        help="repeat for each JSON result; input order determines comparison direction")
    parser.add_argument("--output", type=Path, required=True)

    parser.add_argument("--csv", type=Path, help="optional machine-readable overall and language tables")
    parser.add_argument("--fixture", type=Path, help="optional matching relevance fixture supplying scenario families")
    args = parser.parse_args()
    fixture_sha = None
    fixture_cases = {}
    if args.fixture:
        fixture_raw = args.fixture.read_bytes()
        fixture_sha = hashlib.sha256(fixture_raw).hexdigest()
        for case in json.loads(fixture_raw)["cases"]:
            if case["case_id"] in fixture_cases:
                parser.error("fixture case IDs must be unique")
            fixture_cases[case["case_id"]] = case
    runs, hashes = [], {}
    for spec in args.run:
        if "=" not in spec:
            parser.error("--run must be NAME=PATH")
        name, filename = spec.split("=", 1)
        if not name or not filename:
            parser.error("--run must be NAME=PATH")
        raw = Path(filename).read_bytes()
        run = json.loads(raw)
        rows = normalize_rows(run)
        if args.fixture:
            if run.get("fixture_sha256") != fixture_sha:
                parser.error(f"{name}: fixture hash does not match the supplied fixture")
            for row in rows:
                case = fixture_cases.get(row["case_id"])
                if not case or (case["language"], set(case["relevant_document_ids"])) != (
                    row["language"], set(row["relevant_document_ids"])
                ):
                    parser.error(f"{name}: case does not match the supplied fixture")
                row["scenario_family"] = case.get("scenario_family")
        runs.append((name, rows))
        hashes[name] = hashlib.sha256(raw).hexdigest()
    output = summarize(runs)
    output["input_sha256"] = hashes
    if fixture_sha:
        output["fixture_sha256"] = fixture_sha
    args.output.write_text(json.dumps(output, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    if args.csv:
        def cell(value):
            return "'" + value if isinstance(value, str) and value.lstrip().startswith(("=", "+", "-", "@")) else value
        with args.csv.open("w", newline="", encoding="utf-8") as dest:
            table = csv.writer(dest, lineterminator="\n")
            table.writerow(["run", "language", "attempted", "completed", "failed", "answerable_completed",
                            "no_answer_completed", "clean_empty_on_no_answer", *METRICS])
            for name, data in output["runs"].items():
                for language, block in [("all", data["overall"]), *data["by_language"].items()]:
                    table.writerow([cell(name), cell(language), block["attempted_cases"], block["completed_cases"],
                                    block["failed_cases"], block["answerable_completed_cases"],
                                    block["no_answer_completed_cases"], block["clean_empty_results_on_no_answer"],
                                    *(block["metrics"][m] for m in METRICS)])
    print(json.dumps({"runs": sorted(output["runs"]), "paired_comparisons": len(output["paired_comparisons"]),
                      "output": str(args.output)}, ensure_ascii=False))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
