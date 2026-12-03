"""Native, model-free LlamaIndex BM25 adapter for the synthetic lab corpus."""
from __future__ import annotations

import math
import re
from collections.abc import Mapping, Sequence
from typing import Any


def _tokens(text: str) -> set[str]:
    """Unicode word tokens used only to discard native zero-overlap hits."""
    return set(re.findall(r"[^\W_]+", text.casefold(), flags=re.UNICODE))


def retrieve(query: str, documents: Sequence[Mapping[str, Any]]) -> list[dict[str, Any]]:
    """Rank tenant-filtered document rows with LlamaIndex's native BM25 retriever.

    The caller must tenant-filter ``documents`` before calling this function.
    Returned scores are the retriever's native BM25S scores (not normalized).
    Zero lexical-overlap rows are omitted so an unrelated corpus item is never
    reported as a match merely because the native retriever returns top-k rows.
    """
    if not isinstance(query, str) or not query.strip() or not documents:
        return []
    query_terms = _tokens(query)
    if not query_terms:
        return []

    rows: list[dict[str, Any]] = []
    nodes = []
    for source in documents:
        if not isinstance(source, Mapping):
            raise TypeError("Each LlamaIndex document must be a mapping.")
        row = {
            "document_id": source.get("document_id"),
            "title": source.get("title"),
            "content": source.get("content"),
            "source": source.get("source", "manual"),
            "language": source.get("language", "en"),
        }
        if not all(isinstance(row[key], str) for key in ("document_id", "title", "content", "source", "language")):
            raise ValueError("LlamaIndex document fields must be strings.")
        if not row["document_id"] or not (row["title"].strip() or row["content"].strip()):
            continue
        rows.append(row)

    if not rows:
        return []

    # Import only on use. LlamaIndex's BM25 integration has no embedding or LLM
    # dependency; no model is initialized, contacted or downloaded here.
    from llama_index.core.schema import TextNode
    from llama_index.retrievers.bm25 import BM25Retriever

    for row in rows:
        nodes.append(TextNode(
            id_=row["document_id"],
            text=f"{row['title']}\n{row['content']}",
            metadata={
                "document_id": row["document_id"],
                "source": row["source"],
                "language": row["language"],
            },
        ))

    retriever = BM25Retriever.from_defaults(
        nodes=nodes,
        similarity_top_k=len(nodes),
        verbose=False,
    )
    hits = retriever.retrieve(query.strip())
    by_id = {row["document_id"]: row for row in rows}
    result: list[dict[str, Any]] = []
    for hit in hits:
        node = hit.node
        doc_id = node.metadata.get("document_id")
        row = by_id.get(doc_id)
        score = hit.score
        if row is None or score is None or not math.isfinite(float(score)):
            continue
        if not (_tokens(f"{row['title']} {row['content']}") & query_terms):
            continue
        result.append({**row, "score": float(score)})

    # BM25S score is descending by relevance. Use ID to resolve ties in a
    # stable way across repeated runs. Scores remain native and unnormalized.
    result.sort(key=lambda item: (-item["score"], item["document_id"]))
    return result
