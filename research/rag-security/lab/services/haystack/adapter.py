from __future__ import annotations

import math
import os
import re
from typing import Any

# No third-party usage telemetry for the research service.
os.environ["HAYSTACK_TELEMETRY_ENABLED"] = "false"

from haystack import Document
from haystack.components.retrievers.in_memory import InMemoryBM25Retriever
from haystack.document_stores.in_memory import InMemoryDocumentStore


def terms(value: str) -> set[str]:
    return set(re.findall(r"[^\W_]+", value.casefold(), flags=re.UNICODE))


def retrieve(query: str, documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Native Haystack ranking over this request's already tenant-scoped snapshot."""
    query_terms = terms(query)
    if not documents or not query_terms:
        return []
    lookup = {row["document_id"]: row for row in documents}
    texts = {doc_id: f"{row['title']}\n{row['content']}" for doc_id, row in lookup.items()}
    local_store = InMemoryDocumentStore()
    local_store.write_documents([Document(id=doc_id, content=text) for doc_id, text in texts.items()])
    retriever = InMemoryBM25Retriever(document_store=local_store, top_k=len(lookup))
    rows = retriever.run(query=query)["documents"]
    output = []
    for hit in rows:
        if hit.score is not None and math.isfinite(hit.score) and query_terms & terms(texts[hit.id]):
            output.append({**lookup[hit.id], "score": float(hit.score)})
    return sorted(output, key=lambda row: (-row["score"], row["document_id"]))
