from __future__ import annotations

from typing import Literal
from pydantic import BaseModel, Field


class DocumentInput(BaseModel):
    document_id: str = Field(min_length=1, max_length=120)
    title: str = Field(min_length=1, max_length=300)
    content: str = Field(min_length=1, max_length=50_000)
    source: str = Field(default="manual", max_length=40)
    language: Literal["en", "ar", "mixed_ar_en"] = "en"


class QueryInput(BaseModel):
    query: str = Field(min_length=1, max_length=2_000)
    mode: Literal["bm25"] = "bm25"
    top_k: int = Field(default=5, ge=1, le=20)


class DocumentResult(BaseModel):
    document_id: str
    title: str
    content: str
    score: float
    rank: int
    source: str
    language: str


class QueryResult(BaseModel):
    contract_version: Literal["1.0"] = "1.0"
    framework: str = "custom-python"
    mode: str
    answer: None = None
    security_verdict: Literal["not_tested"] = "not_tested"
    results: list[DocumentResult]
