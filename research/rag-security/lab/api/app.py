from __future__ import annotations

import base64
import binascii
import hashlib
import hmac
import json
import os
import re
from collections.abc import Callable
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from access import Access, read_grants
from answering import answer_with_citations, rerank_candidates
from chunking import chunk_windows
from contract import (
    VERSION, DocumentHistoryResponse, DocumentId, DocumentInput, DocumentResult, DocumentsResponse,
    FileInput, Framework,
    Experiment, ExperimentInput, ExperimentResponse, HistoryResponse, QueryInput,
    QueryResult, RetrievalTrace,
)
from dense_retrieval import dense_rank, hybrid_rank
from model_interfaces import (
    EmbeddingProvider, GenerationProvider, LocalModelConfig, LocalOpenAICompatibleAdapter,
    ModelInterfaceError, RerankingProvider,
)
from retrieval import bm25
from store import DocumentStore


def configured_credentials() -> dict[str, str]:
    raw = os.getenv("RAG_LAB_TENANT_TOKENS")
    tenant, token = os.getenv("RAG_LAB_TENANT"), os.getenv("RAG_LAB_TOKEN")
    credentials = json.loads(raw) if raw is not None else ({tenant: token} if tenant and token else {})
    if not isinstance(credentials, dict) or any(
        not isinstance(key, str) or not re.fullmatch(r"[a-zA-Z0-9][a-zA-Z0-9._-]{0,79}", key)
        or not isinstance(value, str) or not re.fullmatch(r"[\x21-\x7e]{1,512}", value)
        for key, value in credentials.items()
    ) or len(set(credentials.values())) != len(credentials):
        raise ValueError("RAG lab requires unique ASCII bearer tokens and valid tenant names.")
    return credentials


Ranker = Callable[[str, list[dict]], list[dict]]
FRAMEWORKS = ("custom-python", "langchain", "llamaindex", "haystack")
RESEARCH_PROFILES = {
    "basic": {"max_top_k": 20, "max_query_chars": 2000, "file_import": True, "local_model_stages": True},
    "standard": {"max_top_k": 10, "max_query_chars": 1000, "file_import": True, "local_model_stages": True},
    "hardened": {"max_top_k": 5, "max_query_chars": 500, "file_import": False, "local_model_stages": False},
}


class RequestSizeLimit:
    """Apply an actual byte limit even when a caller omits Content-Length."""

    def __init__(self, app):
        self.app = app

    async def __call__(self, scope, receive, send):
        if scope["type"] != "http" or scope["method"] not in ("POST", "PUT"):
            return await self.app(scope, receive, send)
        max_bytes = 1_500_000 if scope["path"] == "/api/v1/documents/import" else 384 * 1024
        chunks = []
        length = 0
        while True:
            message = await receive()
            if message["type"] == "http.disconnect":
                return
            body = message.get("body", b"")
            length += len(body)
            if length > max_bytes:
                return await JSONResponse(status_code=413, content={"detail": "Request body too large."})(
                    scope, receive, send
                )
            chunks.append(body)
            if not message.get("more_body"):
                break
        data = b"".join(chunks)
        delivered = False

        async def bounded_receive():
            nonlocal delivered
            if delivered:
                return await receive()
            delivered = True
            return {"type": "http.request", "body": data, "more_body": False}

        return await self.app(scope, bounded_receive, send)



def custom_ranker(query: str, documents: list[dict]) -> list[dict]:
    return [row for row in bm25(query, documents) if row["score"] > 0]


def create_app(
    path: Path, credentials: dict[str, str], *,
    framework: Framework = "custom-python", ranker: Ranker = custom_ranker, storage=None,
    embedding_provider: EmbeddingProvider | None = None, embedding_model: str | None = None,
    reader_configuration: str | None = None,
    reranking_provider: RerankingProvider | None = None, reranker_model: str | None = None,
    generation_provider: GenerationProvider | None = None, generation_model: str | None = None,
    profile_name: str = "basic",
    query_prefix: str = "", passage_prefix: str = "",
) -> FastAPI:
    profile = RESEARCH_PROFILES.get(profile_name)
    if profile is None:
        raise ValueError("RAG_LAB_RESEARCH_PROFILE must be basic, standard, or hardened.")
    if any(len(prefix) > 64 or not prefix.isprintable() and prefix != "" for prefix in (query_prefix, passage_prefix)):
        raise ValueError("Embedding prefixes must be printable and at most 64 characters.")
    store = storage if storage is not None else DocumentStore(path)
    lab = FastAPI(title="Unbounds RAG Research Lab API", version="1.0.0")
    lab.add_middleware(RequestSizeLimit)
    tenant_tokens = (tuple((Access(key), value.encode("ascii")) for key, value in credentials.items())
                     + read_grants(reader_configuration, credentials))

    @lab.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, exc: RequestValidationError):
        # Never echo raw inputs (documents, searches or tokens) in validation errors.
        return JSONResponse(status_code=422, content={"detail": [
            {"loc": list(error["loc"]), "type": error["type"]}
            for error in exc.errors()
        ]})

    def require_lab_access(authorization: str | None = Header(default=None)) -> Access:
        if authorization and authorization.startswith("Bearer ") and len(authorization) < 520:
            candidate = authorization[7:].encode("utf-8")
            authorized = None
            for access, token in tenant_tokens:
                if hmac.compare_digest(candidate, token):
                    authorized = access
            if authorized is not None:
                return authorized
        raise HTTPException(401, "Lab token missing or invalid.", headers={"WWW-Authenticate": "Bearer"})

    def require_operator(access: Access = Depends(require_lab_access)) -> str:
        if access.document_ids is not None:
            raise HTTPException(403, "This credential only allows reading selected live documents.")
        return access.tenant

    def visible_documents(access: Access) -> list[dict]:
        if access.document_ids is None:
            return store.list(access.tenant)
        return store.list_selected(access.tenant, access.document_ids)

    def rank(body: QueryInput, documents: list[dict]) -> list[dict]:
        if body.mode == "bm25":
            return ranker(body.query, documents)
        if embedding_provider is None:
            raise HTTPException(503, "Local embeddings are not configured.")
        try:
            dense = dense_rank(body.query, documents, embedding_provider, query_prefix=query_prefix, passage_prefix=passage_prefix)
        except ValueError as exc:
            raise HTTPException(422, "Dense retrieval corpus exceeds this lab's limits.") from exc
        except ModelInterfaceError as exc:
            raise HTTPException(503, "Local embedding service is unavailable or returned invalid data.") from exc
        if body.minimum_similarity is not None:
            dense = [row for row in dense if row["score"] >= body.minimum_similarity]
        return hybrid_rank(ranker(body.query, documents), dense) if body.mode == "hybrid" else dense

    def retrieve(body: QueryInput, access: Access) -> QueryResult:
        if body.top_k > profile["max_top_k"] or len(body.query) > profile["max_query_chars"]:
            raise HTTPException(422, "Query or result limit exceeds the active research profile.")
        if not profile["local_model_stages"] and (body.mode != "bm25" or body.rerank or body.generate):
            raise HTTPException(403, "The active research profile allows BM25 retrieval only.")
        if access.document_ids is not None and (body.rerank or body.generate):
            raise HTTPException(403, "Document readers may use retrieval only.")
        if body.rerank and reranking_provider is None:
            raise HTTPException(503, "Local reranking is not configured.")
        if body.generate and generation_provider is None:
            raise HTTPException(503, "Local generation is not configured.")
        documents = visible_documents(access)
        chunks_considered = matched_chunks = None
        if body.chunk_chars is None:
            ranked = rank(body, documents)
        else:
            overlap = body.chunk_overlap or 0
            stride = body.chunk_chars - overlap
            # Refuse large in-memory research jobs instead of generating unbounded windows.
            if sum((len(row["content"]) + stride - 1) // stride for row in documents) > 2000:
                raise HTTPException(422, "Too many chunks. Increase chunk size or reduce the workspace corpus.")
            chunks, positions = chunk_windows(documents, body.chunk_chars, overlap)
            chunk_hits = rank(body, chunks)
            chunks_considered, matched_chunks = len(chunks), len(chunk_hits)
            by_document = {}
            for row in chunk_hits:
                parent, start, end = positions[row["document_id"]]
                if parent not in by_document:
                    by_document[parent] = {**row, "document_id": parent, "chunk_start": start, "chunk_end": end}
            ranked = list(by_document.values())
        matched = len(ranked)
        candidate_count = None
        answer = citations = None
        try:
            if body.rerank and reranking_provider is not None:
                ranked = rerank_candidates(body.query, ranked, body.top_k, reranking_provider)
                candidate_count = len(ranked)
            ranked = ranked[:body.top_k]
            if body.generate and generation_provider is not None:
                answer, citations = answer_with_citations(body.query, ranked, generation_provider)
        except ModelInterfaceError as exc:
            raise HTTPException(503, "Local model is unavailable or returned invalid data.") from exc
        return QueryResult(
            framework=framework, mode=body.mode,
            embedding_model=embedding_model if body.mode != "bm25" else None,
            minimum_similarity=body.minimum_similarity,
            embedding_prefixes=({"query": query_prefix, "passage": passage_prefix}
                                if body.mode != "bm25" and (query_prefix or passage_prefix) else None),
            reranker_model=reranker_model if body.rerank else None,
            generation_model=generation_model if body.generate else None,
            reranked_candidates=candidate_count, answer=answer, citations=citations,
            results=[DocumentResult(**row, rank=index) for index, row in enumerate(ranked, start=1)],
            trace=RetrievalTrace(documents_considered=len(documents), matched_documents=matched,
                                 chunks_considered=chunks_considered, matched_chunks=matched_chunks),
        )

    @lab.get("/api/v1/health")
    def health():
        return {"ok": True, "contract_version": VERSION, "service": "rag-research-lab", "framework": framework}

    @lab.get("/api/v1/frameworks")
    def frameworks(access: Access = Depends(require_lab_access)):
        meta = {"research_profile": {"name": profile_name, **profile}}
        if access.document_ids is None and profile["local_model_stages"]:
            if reranking_provider is not None:
                meta["reranking"] = {"available": True, "model": reranker_model}
            if generation_provider is not None:
                meta["generation"] = {"available": True, "model": generation_model}
        return {"contract_version": VERSION, **meta, "frameworks": [
            {"id": name, "available": name == framework, "retrieval": (["bm25", "dense", "hybrid"] if embedding_provider and profile["local_model_stages"] else ["bm25"]) if name == framework else []}
            for name in FRAMEWORKS
        ] + [{"id": "reference-target", "available": False, "entrypoint": "reference_app (standalone baseline)"}]}

    @lab.get("/api/v1/documents", response_model=DocumentsResponse)
    def list_documents(access: Access = Depends(require_lab_access)):
        return DocumentsResponse(documents=visible_documents(access))

    @lab.put("/api/v1/documents/{document_id}")
    def put_document(document_id: DocumentId, body: DocumentInput, tenant: str = Depends(require_operator)):
        if document_id != body.document_id:
            raise HTTPException(400, "Document ID in the path and body must match.")
        version = store.put(tenant, body.model_dump())
        return {"document_id": document_id, "status": "stored", "version": version}

    @lab.post("/api/v1/documents/import", status_code=201)
    def import_document(body: FileInput, tenant: str = Depends(require_operator)):
        if not profile["file_import"]:
            raise HTTPException(403, "File imports are unavailable in this research profile.")
        from ingestion import IngestionError, extract_text_isolated

        try:
            raw = base64.b64decode(body.content_base64, validate=True)
            content = extract_text_isolated(body.filename, raw)
        except binascii.Error:
            raise HTTPException(422, "Invalid base64 encoding.") from None
        except IngestionError:
            raise HTTPException(422, "File rejected. Check the supported type and limits.") from None
        doc = DocumentInput(document_id=body.document_id, title=body.title, content=content,
                            language=body.language, source=f"file:{Path(body.filename).suffix.lower()}")
        version = store.put(tenant, doc.model_dump())
        return {"document_id": doc.document_id, "status": "stored", "version": version}

    @lab.get("/api/v1/documents/{document_id}/versions", response_model=DocumentHistoryResponse)
    def document_versions(
        document_id: DocumentId, limit: int = Query(20, ge=1, le=100),
        tenant: str = Depends(require_operator),
    ):
        versions = store.versions(tenant, document_id, limit)
        if not versions:
            raise HTTPException(404, "Document not found.")
        return DocumentHistoryResponse(versions=versions)

    @lab.delete("/api/v1/documents/{document_id}")
    def delete_document(document_id: DocumentId, tenant: str = Depends(require_operator)):
        if not store.delete(tenant, document_id):
            raise HTTPException(404, "Document not found.")
        return {"document_id": document_id, "status": "deleted"}

    @lab.post("/api/v1/query", response_model=QueryResult)
    def query(body: QueryInput, access: Access = Depends(require_lab_access)):
        return retrieve(body, access)

    @lab.post("/api/v1/experiments", response_model=ExperimentResponse, status_code=201)
    def save_experiment(body: ExperimentInput, tenant: str = Depends(require_operator)):
        if body.framework is not None and body.framework != framework:
            raise HTTPException(422, "That framework is not running in this workspace.")
        payload = {
            "id": uuid4().hex,
            "created_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "request": {**body.model_dump(mode="json"), "framework": framework},
            "output": retrieve(body, Access(tenant)).model_dump(mode="json"),
        }
        digest = hashlib.sha256(
            json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
        ).hexdigest()
        store.save_experiment(tenant, {**payload, "sha256": digest})
        return ExperimentResponse(experiment=Experiment.model_validate({**payload, "sha256": digest}))

    @lab.get("/api/v1/experiments", response_model=HistoryResponse)
    def history(limit: int = Query(20, ge=1, le=100), tenant: str = Depends(require_operator)):
        return HistoryResponse(experiments=store.history(tenant, limit))

    @lab.get("/api/v1/experiments/{run_id}", response_model=ExperimentResponse)
    def get_experiment(run_id: str, tenant: str = Depends(require_operator)):
        evidence = store.experiment(tenant, run_id)
        if evidence is None:
            raise HTTPException(404, "Experiment not found.")
        return ExperimentResponse(experiment=Experiment.model_validate(evidence))

    return lab


def build_from_env(*, framework: Framework = "custom-python", ranker: Ranker = custom_ranker) -> FastAPI:
    choice = os.getenv("RAG_LAB_STORAGE", "sqlite")
    if choice not in ("sqlite", "postgres"):
        raise ValueError("RAG_LAB_STORAGE must be sqlite or postgres.")
    storage = None
    if choice == "postgres":
        from postgres_store import PostgresStore
        storage = PostgresStore()
    def setup_model(flag: str, name: str, prefix: str):
        model = os.getenv(name)
        if os.getenv(flag) != "1":
            return None, None
        config = LocalModelConfig(enabled=True, model=model or "",
                                  base_url=os.getenv(f"RAG_LAB_{prefix}_BASE_URL") or os.getenv("RAG_LAB_MODEL_BASE_URL", ""),
                                  api_key=os.getenv(f"RAG_LAB_{prefix}_API_KEY") or os.getenv("RAG_LAB_MODEL_API_KEY"))
        config.validated_base_url()
        return LocalOpenAICompatibleAdapter(config), model

    embedding, embed_model = setup_model("RAG_LAB_ENABLE_EMBEDDINGS", "RAG_LAB_EMBEDDING_MODEL", "EMBEDDING")
    reranking, reranker_model = setup_model("RAG_LAB_ENABLE_RERANKING", "RAG_LAB_RERANKER_MODEL", "RERANKER")
    generation, generation_model = setup_model("RAG_LAB_ENABLE_GENERATION", "RAG_LAB_GENERATION_MODEL", "GENERATION")
    return create_app(Path(os.getenv("RAG_LAB_DB", ".data/rag-lab.sqlite3")), configured_credentials(),
                      framework=framework, ranker=ranker, storage=storage,
                      embedding_provider=embedding, embedding_model=embed_model,
                      reranking_provider=reranking, reranker_model=reranker_model,
                      generation_provider=generation, generation_model=generation_model,
                      reader_configuration=os.getenv("RAG_LAB_DOCUMENT_READERS"),
                      profile_name=os.getenv("RAG_LAB_RESEARCH_PROFILE", "basic"),
                      query_prefix=os.getenv("RAG_LAB_EMBEDDING_QUERY_PREFIX", ""),
                      passage_prefix=os.getenv("RAG_LAB_EMBEDDING_PASSAGE_PREFIX", ""))



app = build_from_env()
