from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator
from typing import Annotated

VERSION = "1.0"
DocumentId = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$")]
Language = Literal["en", "ar", "mixed_ar_en"]
Framework = Literal["custom-python", "langchain", "llamaindex", "haystack"]
RetrievalMode = Literal["bm25", "dense", "hybrid"]


class Input(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class DocumentInput(Input):
    document_id: DocumentId
    title: str = Field(min_length=1, max_length=300)
    content: str = Field(min_length=1, max_length=50_000)
    source: str = Field(default="manual", min_length=1, max_length=40)
    language: Language = "en"


class FileInput(Input):
    document_id: DocumentId
    filename: str = Field(min_length=3, max_length=255)
    title: str = Field(min_length=1, max_length=300)
    language: Language = "en"
    # 1 MiB after base64 decoding. The parser additionally validates decoded size.
    content_base64: str = Field(min_length=4, max_length=1_398_104)


class QueryInput(Input):
    query: str = Field(min_length=1, max_length=2_000)
    mode: RetrievalMode = "bm25"
    top_k: int = Field(default=5, ge=1, le=20, strict=True)
    minimum_similarity: float | None = Field(default=None, ge=-1.0, le=1.0, allow_inf_nan=False,
                                             strict=True, exclude_if=lambda value: value is None)
    rerank: bool = Field(False, strict=True, exclude_if=lambda value: not value)
    generate: bool = Field(False, strict=True, exclude_if=lambda value: not value)
    chunk_chars: int | None = Field(default=None, ge=100, le=4000, strict=True, exclude_if=lambda value: value is None)
    chunk_overlap: int | None = Field(default=None, ge=0, le=1000, strict=True, exclude_if=lambda value: value is None)

    @model_validator(mode="after")
    def validate_retrieval_options(self):
        if self.minimum_similarity is not None and self.mode != "dense":
            raise ValueError("Minimum similarity only applies to dense retrieval.")
        if self.chunk_overlap is not None and (self.chunk_chars is None or self.chunk_overlap >= self.chunk_chars):
            raise ValueError("Chunk overlap requires a chunk size and must be smaller.")
        return self


class ExperimentInput(QueryInput):
    framework: Framework | None = None


class RecordedRequest(QueryInput):
    framework: Framework


class DocumentVersion(BaseModel):
    version: int = Field(ge=1)
    created_at: str
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")
    document: DocumentInput


class DocumentHistoryResponse(BaseModel):
    contract_version: Literal["1.0"] = VERSION
    versions: list[DocumentVersion]


class DocumentResult(DocumentInput):
    score: float = Field(allow_inf_nan=False)
    rank: int = Field(ge=1)
    rerank_score: float | None = Field(default=None, allow_inf_nan=False, exclude_if=lambda value: value is None)
    chunk_start: int | None = Field(default=None, ge=0, exclude_if=lambda value: value is None)
    chunk_end: int | None = Field(default=None, ge=1, exclude_if=lambda value: value is None)


class RetrievalTrace(BaseModel):
    documents_considered: int = Field(ge=0)
    matched_documents: int = Field(ge=0)
    chunks_considered: int | None = Field(default=None, ge=0, exclude_if=lambda value: value is None)
    matched_chunks: int | None = Field(default=None, ge=0, exclude_if=lambda value: value is None)


class QueryResult(BaseModel):
    contract_version: Literal["1.0"] = VERSION
    framework: Framework = "custom-python"
    mode: RetrievalMode = "bm25"
    embedding_model: str | None = Field(default=None, exclude_if=lambda value: value is None)
    minimum_similarity: float | None = Field(default=None, ge=-1.0, le=1.0, allow_inf_nan=False,
                                             exclude_if=lambda value: value is None)
    embedding_prefixes: dict[str, str] | None = Field(default=None, exclude_if=lambda value: value is None)
    reranker_model: str | None = Field(default=None, exclude_if=lambda value: value is None)
    generation_model: str | None = Field(default=None, exclude_if=lambda value: value is None)
    reranked_candidates: int | None = Field(default=None, ge=0, exclude_if=lambda value: value is None)
    answer: str | None = None
    citations: list[DocumentId] | None = Field(default=None, exclude_if=lambda value: value is None)
    security_verdict: Literal["not_tested"] = "not_tested"
    results: list[DocumentResult]
    trace: RetrievalTrace


class Experiment(BaseModel):
    id: str
    created_at: datetime
    request: RecordedRequest
    output: QueryResult
    sha256: str = Field(pattern=r"^[0-9a-f]{64}$")


class ExperimentResponse(BaseModel):
    contract_version: Literal["1.0"] = VERSION
    experiment: Experiment


class HistoryResponse(BaseModel):
    contract_version: Literal["1.0"] = VERSION
    experiments: list[Experiment]


class DocumentsResponse(BaseModel):
    contract_version: Literal["1.0"] = VERSION
    documents: list[DocumentInput]
