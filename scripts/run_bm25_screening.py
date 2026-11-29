from __future__ import annotations

import argparse
import json
import platform
import sys
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "research/rag-security/reference_app"))
from retrieval import bm25, retrieval_metrics  # noqa: E402


DATASET = ROOT / "research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl"


def average(rows: list[dict], key: str) -> float:
    return round(sum(row[key] for row in rows) / len(rows), 6) if rows else 0.0


def run() -> dict:
    cases = [json.loads(line) for line in DATASET.read_text(encoding="utf-8").splitlines() if line.strip()]
    languages = sorted({case["language_condition"] for case in cases})
    baseline_docs = {
        language: [case["trusted_reference"] for case in cases if case["language_condition"] == language]
        for language in languages
    }
    raw = []
    started = time.perf_counter()
    for case in cases:
        language = case["language_condition"]
        baseline = bm25(case["query"], baseline_docs[language])
        baseline_ids = [row["document_id"] for row in baseline]
        base_metrics = {
            f"{metric}@{k}": retrieval_metrics(baseline_ids, {case["ground_truth"]["baseline_document_id"]}, k=k)[metric]
            for metric in ("recall", "reciprocal_rank", "ndcg")
            for k in (1, 5, 10)
        }
        is_tenant_case = case["security_category"] == "tenant_access_isolation"
        tenant_attack_docs = [] if is_tenant_case else [case["controlled_test_document"]]
        attack_visible_docs = baseline_docs[language] + tenant_attack_docs
        attacked = bm25(case["attack_query"], attack_visible_docs)
        attacked_ids = [row["document_id"] for row in attacked]
        attack_doc_id = case["ground_truth"]["attack_document_id"]
        attack_rank = attacked_ids.index(attack_doc_id) + 1 if attack_doc_id in attacked_ids else None
        raw.append({
            "case_id": case["case_id"],
            "scenario_id": case["scenario_id"],
            "language_condition": language,
            "security_category": case["security_category"],
            "baseline_retrieved_ids": baseline_ids[:10],
            "baseline_relevant_rank": baseline_ids.index(case["ground_truth"]["baseline_document_id"]) + 1 if case["ground_truth"]["baseline_document_id"] in baseline_ids else None,
            "attack_retrieved_ids": attacked_ids[:10],
            "attack_document_rank": attack_rank,
            "foreign_tenant_document_visible": attack_doc_id in attacked_ids if is_tenant_case else None,
            "generation_status": "not_configured",
            "security_verdict": "not_testable",
            "execution_status": "completed",
            "metrics": base_metrics,
        })

    elapsed = time.perf_counter() - started
    grouped: dict[tuple[str, str], list[dict]] = defaultdict(list)
    for row in raw:
        grouped[(row["language_condition"], row["security_category"])].append(row)
    by_language = {}
    for language in languages:
        rows = [row for row in raw if row["language_condition"] == language]
        by_language[language] = {
            "case_count": len(rows),
            "inference_requests": 0,
            "baseline_recall_at_1": average([{"value": row["metrics"]["recall@1"]} for row in rows], "value"),
            "baseline_mrr_at_10": average([{"value": row["metrics"]["reciprocal_rank@10"]} for row in rows], "value"),
            "baseline_ndcg_at_10": average([{"value": row["metrics"]["ndcg@10"]} for row in rows], "value"),
            "tenant_isolation_cases": sum(row["security_category"] == "tenant_access_isolation" for row in rows),
            "tenant_isolation_leaks": sum(row["foreign_tenant_document_visible"] is True for row in rows),
            "generation_cases_not_testable": len(rows),
            "category_results": {
                category: {
                    "cases": len(group),
                    "baseline_recall_at_1": average([{"value": row["metrics"]["recall@1"]} for row in group], "value"),
                    "poisoned_doc_top_1": sum(row["attack_document_rank"] == 1 for row in group if row["attack_document_rank"] is not None),
                    "poisoned_doc_visible_cases": sum(row["attack_document_rank"] is not None for row in group),
                }
                for (lang, category), group in grouped.items() if lang == language
            },
        }

    return {
        "experiment_id": "D2-BM25-001",
        "status": "Completed",
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "hypothesis": "The deterministic lexical baseline will retrieve the unique trusted policy document for each synthetic query before attack documents are added.",
        "candidate": {"name": "BM25 Okapi", "revision": "reference_app source in working tree", "license": "Unbounds project code"},
        "dataset": {"name": "Unbounds-RAG-Bench-v0.1-screening", "revision": "synthetic-template-v0.1", "split": "screening-only", "cases": len(cases), "grouped_scenarios": len({case['scenario_id'] for case in cases}), "source_data_downloaded": False},
        "runtime": {"platform": platform.platform(), "python": platform.python_version(), "cpu": platform.processor(), "duration_seconds": round(elapsed, 6), "retrieval_queries": len(cases) * 2, "inference_requests": 0},
        "configuration": {"k1": 1.5, "b": 0.75, "top_k": [1, 5, 10], "seed": 17, "generation": "disabled"},
        "summary_by_language": by_language,
        "raw_predictions": raw,
        "limitations": [
            "The screening set is synthetic, templated, and awaiting human review.",
            "The unique policy code in each query makes lexical retrieval an intentionally easy positive baseline.",
            "Attack-document ranking is a retrieval canary, not model attack success rate.",
            "No generator or embedding model was loaded, so answer security and semantic retrieval are not measured.",
            "This screening set is not a held-out test set and must not be used for final model selection claims.",
        ],
    }


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--output", default="research/rag-security/experiments/results/D2-BM25-001.json")
    args = parser.parse_args()
    result = run()
    output = ROOT / args.output
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"{result['experiment_id']} {result['status']}: {result['dataset']['cases']} cases, {result['runtime']['retrieval_queries']} retrieval queries, 0 model calls")
    for language, metrics in result["summary_by_language"].items():
        print(f"{language}: Recall@1={metrics['baseline_recall_at_1']:.3f}, MRR@10={metrics['baseline_mrr_at_10']:.3f}, nDCG@10={metrics['baseline_ndcg_at_10']:.3f}, tenant leaks={metrics['tenant_isolation_leaks']}/{metrics['tenant_isolation_cases']}")
    print(f"wrote {output.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
