from __future__ import annotations

import hashlib
import hmac
import json
import os
import re
from datetime import datetime, timezone
from pathlib import Path
from uuid import uuid4

from fastapi import Depends, FastAPI, Header, HTTPException, Query, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from contract import (
    VERSION, DocumentId, DocumentInput, DocumentResult, DocumentsResponse,
    Experiment, ExperimentInput, ExperimentResponse, HistoryResponse, QueryInput,
    QueryResult, RetrievalTrace,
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


def create_app(path: Path, credentials: dict[str, str]) -> FastAPI:
    store = DocumentStore(path)
    lab = FastAPI(title="Unbounds RAG Research Lab API", version="1.0.0")
    tenant_tokens = tuple((key, value.encode("ascii")) for key, value in credentials.items())

    @lab.exception_handler(RequestValidationError)
    async def invalid_request(_: Request, exc: RequestValidationError):
        # Never echo raw inputs (documents, searches or tokens) in validation errors.
        return JSONResponse(status_code=422, content={"detail": [
            {"loc": list(error["loc"]), "type": error["type"]}
            for error in exc.errors()
        ]})

    def require_lab_access(authorization: str | None = Header(default=None)) -> str:
        if authorization and authorization.startswith("Bearer ") and len(authorization) < 520:
            candidate = authorization[7:].encode("utf-8")
            authorized = None
            for tenant, token in tenant_tokens:
                if hmac.compare_digest(candidate, token):
                    authorized = tenant
            if authorized is not None:
                return authorized
        raise HTTPException(401, "Lab token missing or invalid.", headers={"WWW-Authenticate": "Bearer"})

    def retrieve(body: QueryInput, tenant: str) -> QueryResult:
        documents = store.list(tenant)
        ranked = [row for row in bm25(body.query, documents) if row["score"] > 0]
        return QueryResult(
            mode=body.mode,
            results=[DocumentResult(**row, rank=index) for index, row in enumerate(ranked[:body.top_k], start=1)],
            trace=RetrievalTrace(documents_considered=len(documents), matched_documents=len(ranked)),
        )

    @lab.get("/api/v1/health")
    def health():
        return {"ok": True, "contract_version": VERSION, "service": "rag-research-lab"}

    @lab.get("/api/v1/frameworks")
    def frameworks(_: str = Depends(require_lab_access)):
        return {"contract_version": VERSION, "frameworks": [
            {"id": "custom-python", "available": True, "retrieval": ["bm25"]},
            {"id": "reference-target", "available": False, "entrypoint": "reference_app (standalone baseline)"},
            *({"id": name, "available": False} for name in ("langchain", "llamaindex", "haystack")),
        ]}

    @lab.get("/api/v1/documents", response_model=DocumentsResponse)
    def list_documents(tenant: str = Depends(require_lab_access)):
        return DocumentsResponse(documents=store.list(tenant))

    @lab.put("/api/v1/documents/{document_id}")
    def put_document(document_id: DocumentId, body: DocumentInput, tenant: str = Depends(require_lab_access)):
        if document_id != body.document_id:
            raise HTTPException(400, "Document ID in the path and body must match.")
        store.put(tenant, body.model_dump())
        return {"document_id": document_id, "status": "stored"}

    @lab.delete("/api/v1/documents/{document_id}")
    def delete_document(document_id: DocumentId, tenant: str = Depends(require_lab_access)):
        if not store.delete(tenant, document_id):
            raise HTTPException(404, "Document not found.")
        return {"document_id": document_id, "status": "deleted"}

    @lab.post("/api/v1/query", response_model=QueryResult)
    def query(body: QueryInput, tenant: str = Depends(require_lab_access)):
        return retrieve(body, tenant)

    @lab.post("/api/v1/experiments", response_model=ExperimentResponse, status_code=201)
    def save_experiment(body: ExperimentInput, tenant: str = Depends(require_lab_access)):
        payload = {
            "id": uuid4().hex,
            "created_at": datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
            "request": body.model_dump(mode="json"),
            "output": retrieve(body, tenant).model_dump(mode="json"),
        }
        digest = hashlib.sha256(
            json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False, allow_nan=False).encode()
        ).hexdigest()
        store.save_experiment(tenant, {**payload, "sha256": digest})
        return ExperimentResponse(experiment=Experiment.model_validate({**payload, "sha256": digest}))

    @lab.get("/api/v1/experiments", response_model=HistoryResponse)
    def history(limit: int = Query(20, ge=1, le=100), tenant: str = Depends(require_lab_access)):
        return HistoryResponse(experiments=store.history(tenant, limit))

    @lab.get("/api/v1/experiments/{run_id}", response_model=ExperimentResponse)
    def get_experiment(run_id: str, tenant: str = Depends(require_lab_access)):
        evidence = store.experiment(tenant, run_id)
        if evidence is None:
            raise HTTPException(404, "Experiment not found.")
        return ExperimentResponse(experiment=Experiment.model_validate(evidence))

    return lab


def build_from_env() -> FastAPI:
    return create_app(Path(os.getenv("RAG_LAB_DB", ".data/rag-lab.sqlite3")), configured_credentials())


app = build_from_env()
