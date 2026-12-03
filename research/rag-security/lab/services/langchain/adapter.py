"""LangChain-native BM25 adapter for the shared RAG research contract.

This module receives already tenant-filtered documents from the shared API. It
does not open storage, call a model, or fetch data. Scores are raw values from
LangChain's underlying rank_bm25.BM25Okapi implementation, not probabilities.
"""

from __future__ import annotations

import math
import re
from typing import Any

from langchain_community.retrievers import BM25Retriever
from langchain_core.documents import Document

_TOKEN_RE = re.compile(r"[^\W_]+", flags=re.UNICODE)


def _tokenize(text: str) -> list[str]:
    return _TOKEN_RE.findall(text.casefold())


def retrieve(query: str, documents: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Return the framework-native BM25 ordering for tenant-filtered rows.

    Query/document tokens must overlap to count as a retrieval hit. Stable
    document-ID ordering breaks native BM25 score ties deterministically.
    Empty query tokens and empty corpora safely return no results.
    """
    query_tokens = _tokenize(query)
    if not query_tokens or not documents:
        return []

    indexed: list[dict[str, Any]] = []
    langchain_documents: list[Document] = []
    for row in documents:
        document_id = row.get("document_id")
        title = row.get("title")
        content = row.get("content")
        if not isinstance(document_id, str) or not isinstance(title, str) or not isinstance(content, str):
            raise ValueError("LangChain retrieval requires document_id, title, and content strings.")
        text = f"{title}\n{content}"
        indexed.append({**row, "_tokens": set(_tokenize(text))})
        langchain_documents.append(
            Document(
                page_content=text,
                metadata={"document_id": document_id},
            )
        )

    # Use LangChain's real Runnable retriever, not an in-house scoring
    # implementation. Keeping k equal to corpus size lets the adapter apply a
    # stable tie break and score-based no-match filter after native ranking.
    retriever = BM25Retriever.from_documents(
        langchain_documents,
        k=len(langchain_documents),
        preprocess_func=_tokenize,
    )
    native_ranked = retriever.invoke(query)

    # The public retriever returns Documents but not relevance scores. Obtain
    # raw scores from the same native vectorizer initialized by from_documents;
    # this preserves native BM25 scoring without pretending the scores are
    # normalized. Document order here is the same corpus order passed above.
    raw_scores = retriever.vectorizer.get_scores(query_tokens)
    score_by_id: dict[str, float] = {}
    row_by_id = {row["document_id"]: row for row in indexed}
    for row, score in zip(indexed, raw_scores, strict=True):
        value = float(score)
        if not math.isfinite(value):
            continue
        score_by_id[row["document_id"]] = value

    native_ids = [str(doc.metadata["document_id"]) for doc in native_ranked]
    results = []
    query_token_set = set(query_tokens)
    for document_id in native_ids:
        row = row_by_id.get(document_id)
        score = score_by_id.get(document_id)
        if row is None or score is None or not (row["_tokens"] & query_token_set):
            continue
        results.append({key: value for key, value in row.items() if key != "_tokens"} | {"score": score})

    # Scores are the primary sort criterion. IDs are canonical tie-breaks,
    # avoiding nondeterministic equal-score ordering from numpy argsort.
    results.sort(key=lambda item: (-item["score"], item["document_id"]))
    return results
