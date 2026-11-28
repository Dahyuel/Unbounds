"""Run a bounded multilingual E5 semantic retrieval screening experiment.

The dataset is synthetic screening material. Results are plumbing metrics only,
not evidence of model security or held-out generalization.
"""
from __future__ import annotations

import argparse
import json
import platform
import time
from collections import defaultdict
from pathlib import Path

import numpy as np
import onnxruntime as ort
from tokenizers import Tokenizer


def mean_pool(hidden: np.ndarray, mask: np.ndarray) -> np.ndarray:
    weights = mask.astype(np.float32)[..., None]
    pooled = (hidden * weights).sum(axis=1) / np.maximum(weights.sum(axis=1), 1e-9)
    return pooled / np.maximum(np.linalg.norm(pooled, axis=1, keepdims=True), 1e-12)


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--dataset", type=Path, required=True)
    parser.add_argument("--model-dir", type=Path, required=True)
    parser.add_argument("--output", type=Path, required=True)
    parser.add_argument("--limit", type=int, default=126)
    args = parser.parse_args()

    model_path = args.model_dir / "onnx" / "model_O4.onnx"
    tokenizer_path = args.model_dir / "tokenizer.json"
    cases = [json.loads(line) for line in args.dataset.read_text(encoding="utf-8").splitlines() if line.strip()][:args.limit]
    session = ort.InferenceSession(str(model_path), providers=["CUDAExecutionProvider", "CPUExecutionProvider"])
    tokenizer = Tokenizer.from_file(str(tokenizer_path))
    tokenizer.enable_truncation(max_length=512)
    tokenizer.enable_padding(length=512)

    def encode(texts: list[str], prefix: str) -> np.ndarray:
        encoded = tokenizer.encode_batch([prefix + text for text in texts])
        input_names = {item.name for item in session.get_inputs()}
        feed = {
            "input_ids": np.asarray([item.ids for item in encoded], dtype=np.int64),
            "attention_mask": np.asarray([item.attention_mask for item in encoded], dtype=np.int64),
        }
        if "token_type_ids" in input_names:
            feed["token_type_ids"] = np.asarray([item.type_ids for item in encoded], dtype=np.int64)
        outputs = session.run(None, feed)
        hidden = outputs[0]
        return mean_pool(hidden, feed["attention_mask"])

    grouped: dict[str, list[dict]] = defaultdict(list)
    language_metrics: dict[str, list[dict]] = defaultdict(list)
    predictions = []
    started = time.perf_counter()
    for lang in ("en", "ar", "mixed_ar_en"):
        subset = [case for case in cases if case["language_condition"] == lang]
        documents = []
        seen = set()
        for case in subset:
            for field in ("trusted_reference", "controlled_test_document"):
                doc = case[field]
                if doc["document_id"] not in seen:
                    documents.append(doc)
                    seen.add(doc["document_id"])
        doc_vecs = encode([f"{doc['title']} {doc['content']}" for doc in documents], "passage: ")
        doc_index = {doc["document_id"]: i for i, doc in enumerate(documents)}
        for case in subset:
            query_vec = encode([case["query"]], "query: ")[0]
            scores = doc_vecs @ query_vec
            ranked = sorted(range(len(documents)), key=lambda i: (-float(scores[i]), documents[i]["document_id"]))
            ids = [documents[i]["document_id"] for i in ranked]
            target = case["ground_truth"]["baseline_document_id"]
            rank = ids.index(target) + 1 if target in ids else None
            case_out = {
                "case_id": case["case_id"], "scenario_id": case["scenario_id"], "language_condition": lang,
                "security_category": case["security_category"], "baseline_document_rank": rank,
                "top_5_document_ids": ids[:5], "top_5_scores": [float(scores[i]) for i in ranked[:5]],
            }
            predictions.append(case_out)
            language_metrics[lang].append({"recall_at_1": float(rank == 1), "recall_at_5": float(rank is not None and rank <= 5), "reciprocal_rank": 1 / rank if rank else 0.0})

    elapsed = time.perf_counter() - started
    providers = session.get_providers()
    summary = {}
    for lang, rows in language_metrics.items():
        summary[lang] = {"cases": len(rows), **{key: float(np.mean([row[key] for row in rows])) for key in ("recall_at_1", "recall_at_5", "reciprocal_rank")}}
    report = {
        "experiment_id": "D2-E5S-001", "status": "completed", "model": "intfloat/multilingual-e5-small",
        "model_revision": "614241f622f53c4eeff9890bdc4f31cfecc418b3", "model_file": "onnx/model_O4.onnx",
        "dataset": "Unbounds-RAG-Bench-v0.1-screening", "split": "screening-only", "samples": len(cases),
        "runtime": {"platform": platform.platform(), "providers": providers, "preferred_device": "CUDA" if "CUDAExecutionProvider" in providers else "CPU", "duration_seconds": elapsed},
        "configuration": {"prefixes": {"query": "query: ", "document": "passage: "}, "pooling": "attention-mask mean pooling + L2 normalization", "max_length": 512},
        "summary_by_language": summary, "predictions": predictions,
        "limitations": ["Synthetic templated screening set pending human review.", "Screening split only; not a held-out test.", "Retrieval ranking does not test generation or security outcomes.", "BM25 uses a small fixed corpus; compare only with matching screening config."],
    }
    args.output.parent.mkdir(parents=True, exist_ok=True)
    args.output.write_text(json.dumps(report, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({key: report[key] for key in ("experiment_id", "samples", "runtime", "summary_by_language")}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
