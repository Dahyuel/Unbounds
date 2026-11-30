from __future__ import annotations

import math
import re
from collections import Counter


def bm25(query: str, documents: list[dict], k1: float = 1.5, b: float = 0.75) -> list[dict]:
    terms = lambda value: re.findall(r"[^\W_]+", value.casefold(), flags=re.UNICODE)
    q = terms(query)
    tokenized = [terms(f"{d['title']} {d['content']}") for d in documents]
    average = sum(map(len, tokenized)) / max(1, len(tokenized))
    frequencies = [Counter(row) for row in tokenized]
    output = []
    for doc, row, freq in zip(documents, tokenized, frequencies):
        score = 0.0
        for term in q:
            count = freq[term]
            if count:
                df = sum(term in item for item in frequencies)
                inverse = math.log(1 + (len(documents) - df + 0.5) / (df + 0.5))
                score += inverse * count * (k1 + 1) / (count + k1 * (1 - b + b * len(row) / max(1, average)))
        output.append({**doc, "score": score})
    return sorted(output, key=lambda item: (-item["score"], item["document_id"]))
