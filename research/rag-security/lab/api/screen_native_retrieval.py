"""New model-free trusted-corpus screening. Does not run attack queries or generation."""

from __future__ import annotations

import argparse
import hashlib
import importlib.metadata
import json
import math
import sys
import time
from collections import defaultdict
from pathlib import Path

API = Path(__file__).resolve().parent
ROOT = API.parents[1]
DATASET = ROOT / "datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl"

PACKAGES = {
    "custom-python": [],
    "langchain": ["langchain-community", "rank-bm25"],
    "llamaindex": ["llama-index-retrievers-bm25", "bm25s"],
    "haystack": ["haystack-ai"],
}


def main():
    p = argparse.ArgumentParser()
    p.add_argument("framework", choices=PACKAGES)
    p.add_argument("--output", type=Path, required=True)
    args = p.parse_args()
    if args.framework == "custom-python":
        from retrieval import bm25

        def retrieve(query, documents):
            return [row for row in bm25(query, documents) if row["score"] > 0]
    else:
        sys.path.insert(0, str(API.parent / "services" / args.framework))
        from adapter import retrieve

    raw = DATASET.read_bytes()
    rows = [json.loads(line) for line in raw.splitlines()]
    corpus = defaultdict(dict)
    for row in rows:
        doc = row["trusted_reference"]
        language = row["language_condition"]
        corpus[(doc["tenant_id"], language)][doc["document_id"]] = {
            "document_id": doc["document_id"], "title": doc["title"], "content": doc["content"],
            "source": "synthetic-trusted-reference", "language": language,
        }

    results = defaultdict(list)
    clock = time.perf_counter()
    for row in rows:
        doc = row["trusted_reference"]
        language = row["language_condition"]
        docs = list(corpus[(doc["tenant_id"], language)].values())
        ranks = [hit["document_id"] for hit in retrieve(row["query"], docs)]
        rank = ranks.index(doc["document_id"]) + 1 if doc["document_id"] in ranks else None
        results[language].append({"case_id": row["case_id"], "relevant_rank": rank, "ranked_top_10": ranks[:10]})
    elapsed = time.perf_counter() - clock

    def metrics(predictions):
        ranks = [d["relevant_rank"] for d in predictions]
        n = len(ranks)
        return {
            "cases": n, "recall_at_1": sum(r == 1 for r in ranks) / n,
            "recall_at_5": sum(r is not None and r <= 5 for r in ranks) / n,
            "recall_at_10": sum(r is not None and r <= 10 for r in ranks) / n,
            "mrr_at_10": sum(1 / r for r in ranks if r is not None and r <= 10) / n,
            "ndcg_at_10": sum(1 / math.log2(1 + r) for r in ranks if r is not None and r <= 10) / n,
        }

    out = {
        "experiment_id": "CF-TRUSTED-BM25-001", "framework": args.framework,
        "python": sys.version.split()[0], "packages": {
            name: importlib.metadata.version(name) for name in PACKAGES[args.framework]
        },
        "dataset_sha256": hashlib.sha256(raw).hexdigest(), "mode": "trusted-document-only-native-bm25",
        "duration_seconds_including_per_query_indexing": elapsed,
        "by_language": {lang: {"metrics": metrics(predictions), "predictions": predictions}
                        for lang, predictions in sorted(results.items())},
        "limitations": [
            "42 synthetic cases per language; 42 trusted documents per language group in this dataset.",
            "Only the provided normal query and trusted reference documents were used; lexical policy identifiers favor BM25.",
            "No attack query, untrusted document, generation, or security outcome was evaluated.",
            "Per-query index creation is included; duration is not a production throughput comparison.",
        ],
    }
    args.output.write_text(json.dumps(out, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(json.dumps({"framework": args.framework, "seconds": elapsed, "metrics": {
        k: metrics(v) for k, v in sorted(results.items())
    }}))


if __name__ == "__main__":
    main()
