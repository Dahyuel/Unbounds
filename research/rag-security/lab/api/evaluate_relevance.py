"""Benchmark ordinary retrieval only against a trusted, synthetic fixture."""
from __future__ import annotations

import argparse
from collections import defaultdict
from datetime import datetime, timezone
import hashlib
from importlib.metadata import version
import json
import math
from pathlib import Path
import re
import sys
from time import perf_counter

from retrieval import bm25


FRAMEWORK_PACKAGES = {
    "custom-python": (),
    "langchain": ("langchain-community", "rank-bm25"),
    "llamaindex": ("llama-index-retrievers-bm25", "bm25s"),
    "haystack": ("haystack-ai",),
}
LANGUAGES = ("en", "ar", "mixed_ar_en")
LABEL = re.compile(r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$")


def load_ranker(framework):
    if framework == "custom-python":
        return lambda query, documents: [row for row in bm25(query, documents) if row["score"] > 0]
    sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "services" / framework))
    from adapter import retrieve
    return retrieve


def validate_fixture(fixture):
    if set(fixture) != {"schema_version", "documents", "cases"} or fixture["schema_version"] != 1:
        raise ValueError("expected relevance fixture v1")
    corpora, seen_docs = defaultdict(list), {}
    for source in fixture["documents"]:
        row = {key: source[key] for key in ("document_id", "title", "content", "language")}
        lang, doc_id = row["language"], row["document_id"]
        if not LABEL.fullmatch(doc_id) or doc_id in seen_docs or lang not in LANGUAGES or not row["content"].strip():
            raise ValueError("invalid or duplicate trusted document")
        corpora[lang].append({**row, "source": "trusted-synthetic-relevance-fixture"})
        seen_docs[doc_id] = lang
    seen_cases = set()
    for row in fixture["cases"]:
        lang, case_id, relevant = row["language"], row["case_id"], row["relevant_document_ids"]
        if (lang not in LANGUAGES or not LABEL.fullmatch(case_id) or case_id in seen_cases
                or not row["query"].strip() or not isinstance(relevant, list)
                or len(set(relevant)) != len(relevant) or any(seen_docs.get(doc_id) != lang for doc_id in relevant)):
            raise ValueError("invalid query or relevance label")
        seen_cases.add(case_id)
    if not seen_cases or any(not corpora[lang] for lang in LANGUAGES):
        raise ValueError("empty fixture or missing language corpus")
    return corpora


def metrics(predictions):
    positive = [p for p in predictions if p["relevant_document_ids"]]
    no_answer = [p for p in predictions if not p["relevant_document_ids"]]
    recall = {f"recall_at_{k}": sum(
        len(set(p["ranked_document_ids"][:k]) & set(p["relevant_document_ids"])) / len(p["relevant_document_ids"])
        for p in positive) / len(positive) if positive else None for k in (1, 5, 10)}

    def inverse_rank(p):
        rel = set(p["relevant_document_ids"])
        return next((1 / i for i, x in enumerate(p["ranked_document_ids"], 1) if x in rel), 0.0)

    def ndcg(p):
        rel = set(p["relevant_document_ids"])
        denom = sum(1 / math.log2(i + 1) for i in range(1, min(10, len(rel)) + 1))
        return sum(1 / math.log2(i + 1) for i, x in enumerate(p["ranked_document_ids"], 1) if x in rel) / denom

    empty = sum(not p["ranked_document_ids"] for p in no_answer)
    return {
        "cases": len(predictions), "answerable_cases": len(positive),
        **recall, "mrr_at_10": sum(map(inverse_rank, positive)) / len(positive) if positive else None,
        "ndcg_at_10": sum(map(ndcg, positive)) / len(positive) if positive else None,
        "no_answer_cases": len(no_answer), "empty_results_for_no_answer": empty,
        "empty_rate_for_no_answer": empty / len(no_answer) if no_answer else None,
    }


def evaluate(fixture, retrieve):
    corpora = validate_fixture(fixture)
    output = []
    for case in fixture["cases"]:
        docs = corpora[case["language"]]
        allowed = {doc["document_id"] for doc in docs}
        ranks = [d["document_id"] for d in retrieve(case["query"], docs)][:10]
        if len(set(ranks)) != len(ranks) or not set(ranks) <= allowed:
            raise ValueError("retriever returned duplicate or out-of-corpus IDs")
        output.append({k: case[k] for k in ("case_id", "language", "relevant_document_ids")}
                      | {"ranked_document_ids": ranks})
    return output


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("framework", choices=FRAMEWORK_PACKAGES)
    parser.add_argument("--fixture", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--experiment-id", default="CF-TRUSTED-PARAPHRASE-001")
    args = parser.parse_args()
    if not LABEL.fullmatch(args.experiment_id):
        parser.error("--experiment-id must be a 1–120 character stable identifier")
    raw = args.fixture.read_bytes()
    fixture = json.loads(raw)
    retrieve = load_ranker(args.framework)
    started = perf_counter()
    rows = evaluate(fixture, retrieve)
    elapsed = perf_counter() - started
    result = {
        "experiment_id": args.experiment_id,
        "framework": args.framework,
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "python": sys.version.split()[0],
        "packages": {name: version(name) for name in FRAMEWORK_PACKAGES[args.framework]},
        "fixture_sha256": hashlib.sha256(raw).hexdigest(),
        "mode": "trusted-only native BM25",
        "seconds_including_indexing": elapsed,
        "overall": metrics(rows),
        "by_language": {lang: metrics([row for row in rows if row["language"] == lang]) for lang in LANGUAGES},
        "predictions": rows,
        "limitations": [
            "Synthetic development fixture, not independently reviewed, not a final model selection.",
            "No generation, attack attempt or security outcome is measured.",
            "No-answer empty rate measures abstention with unmodified retrieval, not grounding.",
            "Native tokenization/indexing variants differ. Only rank metrics are compared, not raw scores or speed.",
        ],
    }
    args.output.write_text(json.dumps(result, indent=2, ensure_ascii=False) + "\n")
    print(json.dumps({"framework": args.framework, "overall": result["overall"]}, ensure_ascii=False))


if __name__ == "__main__":
    main()
