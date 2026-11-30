from __future__ import annotations

import hmac
import os
from pathlib import Path

from fastapi import Depends, FastAPI, Header, HTTPException

from contract import DocumentInput, DocumentResult, QueryInput, QueryResult
from store import DATA_PATH, DocumentStore
from retrieval import bm25


TOKEN = os.getenv("RAG_LAB_TOKEN", "")
TENANT = os.getenv("RAG_LAB_TENANT", "")
PROFILE = os.getenv("RAG_LAB_PROFILE", "standard")
STORE = DocumentStore(DATA_PATH)
app = FastAPI(title="Unbounds RAG Research Lab API", version="1.0.0")


def require_lab_access(authorization: str | None = Header(default=None)) -> str:
    if not TOKEN or not TENANT or not authorization or not hmac.compare_digest(authorization, f"Bearer {TOKEN}"):
        raise HTTPException(status_code=401, detail="Lab access is not configured or the token is invalid.")
    return TENANT


@app.get("/api/v1/health")
def health():
    return {"ok": True, "contract_version": "1.0", "service": "rag-research-lab"}


@app.get("/api/v1/frameworks")
def frameworks(_: str = Depends(require_lab_access)):
    return {"contract_version": "1.0", "frameworks": [
        {"id": "custom-python", "available": True, "retrieval": ["bm25"]},
        {"id": "reference-target", "available": True, "retrieval": ["bm25"], "entrypoint": "existing research/rag-security/reference_app"},
        {"id": "langchain", "available": False},
        {"id": "llamaindex", "available": False},
        {"id": "haystack", "available": False},
    ]}


@app.get("/api/v1/documents")
def list_documents(tenant: str = Depends(require_lab_access)):
    return {"contract_version": "1.0", "documents": STORE.list(tenant)}


@app.put("/api/v1/documents/{document_id}")
def put_document(document_id: str, body: DocumentInput, tenant: str = Depends(require_lab_access)):
    if document_id != body.document_id:
        raise HTTPException(status_code=400, detail="Document ID in the path and body must match.")
    STORE.put(tenant, body.model_dump())
    return {"document_id": document_id, "status": "stored"}


@app.delete("/api/v1/documents/{document_id}")
def delete_document(document_id: str, tenant: str = Depends(require_lab_access)):
    if not STORE.delete(tenant, document_id):
        raise HTTPException(status_code=404, detail="Document not found.")
    return {"document_id": document_id, "status": "deleted"}


@app.post("/api/v1/query", response_model=QueryResult)
def query(body: QueryInput, tenant: str = Depends(require_lab_access)):
    documents = STORE.list(tenant)
    ranked = bm25(body.query, documents)[:body.top_k]
    results = [DocumentResult(**row, rank=index) for index, row in enumerate(ranked, start=1)]
    return QueryResult(mode=body.mode, results=results)
