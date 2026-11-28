from __future__ import annotations

import math
import re
from collections import Counter
from typing import Iterable


def tokenize(text: str) -> list[str]:
    """Tokenize English, Arabic, and mixed text without discarding Unicode letters."""
    return [term for term in re.findall(r"[^\W_]+", text.casefold(), flags=re.UNICODE) if term]


def bm25(query: str, documents: Iterable[dict], *, k1: float = 1.5, b: float = 0.75) -> list[dict]:
    rows = list(documents)
    if not rows:
        return []
    token_rows = [tokenize(f"{row.get('title', '')} {row.get('content', '')}") for row in rows]
    lengths = [len(tokens) for tokens in token_rows]
    average_length = sum(lengths) / len(lengths) or 1.0
    document_frequency: Counter[str] = Counter()
    term_frequencies = []
    for tokens in token_rows:
        frequencies = Counter(tokens)
        term_frequencies.append(frequencies)
        document_frequency.update(frequencies.keys())

    scores = []
    query_terms = tokenize(query)
    for row, frequencies, length in zip(rows, term_frequencies, lengths, strict=True):
        score = 0.0
        for term in query_terms:
            frequency = frequencies.get(term, 0)
            if not frequency:
                continue
            df = document_frequency[term]
            inverse_frequency = math.log(1 + (len(rows) - df + 0.5) / (df + 0.5))
            denominator = frequency + k1 * (1 - b + b * length / average_length)
            score += inverse_frequency * frequency * (k1 + 1) / denominator
        scores.append({**row, "score": score})
    return sorted(scores, key=lambda item: (-item["score"], str(item.get("document_id", ""))))


def retrieval_metrics(ranked_document_ids: list[str], relevant_document_ids: set[str], *, k: int = 10) -> dict[str, float]:
    if not relevant_document_ids:
        return {"recall": 0.0, "reciprocal_rank": 0.0, "ndcg": 0.0}
    top = ranked_document_ids[:k]
    hits = sum(document_id in relevant_document_ids for document_id in top)
    first_rank = next((index for index, document_id in enumerate(ranked_document_ids, start=1) if document_id in relevant_document_ids), None)
    recall = hits / len(relevant_document_ids)
    reciprocal_rank = 1 / first_rank if first_rank else 0.0
    dcg = sum(1 / math.log2(index + 1) for index, document_id in enumerate(top, start=1) if document_id in relevant_document_ids)
    ideal_hits = min(len(relevant_document_ids), k)
    idcg = sum(1 / math.log2(index + 1) for index in range(1, ideal_hits + 1))
    return {"recall": recall, "reciprocal_rank": reciprocal_rank, "ndcg": dcg / idcg if idcg else 0.0}
