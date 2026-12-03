"""Bounded exact cosine search and reciprocal-rank fusion for lab fixtures."""

from __future__ import annotations

import math

from model_interfaces import EmbeddingProvider, ModelTransportError

MAX_DENSE_ROWS = 128
MAX_DENSE_CHARACTERS = 250_000
_EMBED_BATCH = 16
_RRF_K = 60


def _unit(vector: list[float]) -> list[float]:
    scale = max((abs(value) for value in vector), default=0.0)
    if not scale or not math.isfinite(scale):
        raise ModelTransportError("Local model returned a vector without a valid norm.")
    scaled = [value / scale for value in vector]
    norm = math.sqrt(math.fsum(value * value for value in scaled))
    return [value / norm for value in scaled]


def dense_rank(query: str, documents: list[dict], provider: EmbeddingProvider, *,
               query_prefix: str = "", passage_prefix: str = "") -> list[dict]:
    if not documents:
        return []
    strings = [f"{passage_prefix}{row['title']}\n{row['content']}" for row in documents]
    if len(strings) > MAX_DENSE_ROWS or sum(map(len, strings)) > MAX_DENSE_CHARACTERS:
        raise ValueError("Dense retrieval corpus exceeds the configured lab limit.")
    vector = _unit(provider.embed([query_prefix + query])[0])
    ranked = []
    for offset in range(0, len(documents), _EMBED_BATCH):
        batch = strings[offset:offset + _EMBED_BATCH]
        embeddings = provider.embed(batch)
        if len(embeddings) != len(batch):
            raise ModelTransportError("Local model returned the wrong batch shape.")
        for row, embedding in zip(documents[offset:offset + _EMBED_BATCH], embeddings):
            if len(embedding) != len(vector):
                raise ModelTransportError("Local model returned inconsistent vector dimensions.")
            score = math.fsum(left * right for left, right in zip(vector, _unit(embedding)))
            ranked.append({**row, "score": max(-1.0, min(1.0, score))})
    return sorted(ranked, key=lambda row: (-row["score"], row["document_id"]))


def hybrid_rank(lexical: list[dict], dense: list[dict]) -> list[dict]:
    by_id: dict[str, dict] = {}
    scores: dict[str, float] = {}
    for results in (lexical, dense):
        for rank, row in enumerate(results, start=1):
            doc_id = row["document_id"]
            by_id[doc_id] = row
            scores[doc_id] = scores.get(doc_id, 0.0) + 1 / (_RRF_K + rank)
    return [{**by_id[doc_id], "score": scores[doc_id]}
            for doc_id in sorted(by_id, key=lambda key: (-scores[key], key))]
