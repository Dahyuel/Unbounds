from __future__ import annotations

from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints
from typing import Annotated

VERSION = "1.0"
DocumentId = Annotated[str, StringConstraints(pattern=r"^[a-zA-Z0-9][a-zA-Z0-9._-]{0,119}$")]
Language = Literal["en", "ar", "mixed_ar_en"]
Framework = Literal["custom-python", "langchain", "llamaindex", "haystack"]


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
    mode: Literal["bm25"] = "bm25"
    top_k: int = Field(default=5, ge=1, le=20, strict=True)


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


class RetrievalTrace(BaseModel):
    documents_considered: int = Field(ge=0)
    matched_documents: int = Field(ge=0)


class QueryResult(BaseModel):
    contract_version: Literal["1.0"] = VERSION
    framework: Framework = "custom-python"
    mode: Literal["bm25"] = "bm25"
    answer: None = None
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
