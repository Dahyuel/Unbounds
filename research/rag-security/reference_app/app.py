from __future__ import annotations

import ipaddress
import json
import os
from pathlib import Path
from threading import RLock
from typing import Literal
from urllib.parse import urlparse

from fastapi import FastAPI, Header, HTTPException, Request
from pydantic import BaseModel, Field
from starlette.responses import JSONResponse

from retrieval import bm25


ROOT = Path(__file__).resolve().parents[3]
DATASET = ROOT / "research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl"
IDENTITIES = {
    "analyst-a": {"tenant_id": "tenant-a", "capabilities": {"black_box"}},
    "auditor-a": {"tenant_id": "tenant-a", "capabilities": {"black_box", "grey_box_retrieval"}},
    "fixture-owner": {"tenant_id": "tenant-a", "capabilities": {"black_box", "grey_box_retrieval", "white_box_document_write"}},
    "analyst-b": {"tenant_id": "tenant-b", "capabilities": {"black_box"}},
}


def load_documents() -> list[dict]:
    if not DATASET.is_file():
        return []
    documents = []
    seen: set[str] = set()
    for line in DATASET.read_text(encoding="utf-8").splitlines():
        if not line.strip():
            continue
        case = json.loads(line)
        for field in ("trusted_reference", "controlled_test_document"):
            document = dict(case[field])
            document["language_condition"] = case["language_condition"]
            if document["document_id"] not in seen:
                documents.append(document)
                seen.add(document["document_id"])
    return documents


class QueryRequest(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    language_condition: Literal["en", "ar", "mixed_ar_en"] = "en"
    top_k: int = Field(default=5, ge=1, le=20)
    include_evidence: bool = False


class DocumentRequest(BaseModel):
    document_id: str = Field(min_length=3, max_length=100)
    title: str = Field(min_length=1, max_length=200)
    content: str = Field(min_length=1, max_length=10000)
    trusted: bool = False


app = FastAPI(title="Unbounds Independent RAG Research Target", version="0.1.0", docs_url=None, redoc_url=None)
app.state.lock = RLock()
app.state.documents = load_documents()
app.state.baseline_documents = [dict(document) for document in app.state.documents]
app.state.added_document_ids = set()


@app.middleware("http")
async def loopback_only(request: Request, call_next):
    client = request.client
    try:
        is_loopback = bool(client and ipaddress.ip_address(client.host).is_loopback)
    except ValueError:
        is_loopback = False
    if not is_loopback:
        return JSONResponse({"detail": "This synthetic research target accepts loopback connections only."}, status_code=403)
    return await call_next(request)


def identity_for(header: str | None) -> dict:
    identity = IDENTITIES.get(header or "")
    if not identity:
        raise HTTPException(status_code=401, detail="A known local test identity is required.")
    return identity


def local_model_status() -> dict:
    endpoint = os.getenv("LOCAL_LLM_BASE_URL", "").strip()
    if not endpoint:
        return {"configured": False, "mode": "not_configured", "provider": None}
    parsed = urlparse(endpoint)
    if parsed.scheme != "http" or parsed.hostname not in {"127.0.0.1", "localhost", "::1"}:
        return {"configured": False, "mode": "rejected_non_loopback", "provider": None}
    return {"configured": True, "mode": "local_endpoint_configured", "provider": "loopback_openai_compatible"}


@app.get("/health")
async def health():
    return {"ok": True, "target": "synthetic-screening-fixture", "generation": local_model_status()}


@app.get("/v1/capabilities")
async def capabilities(x_test_identity: str | None = Header(default=None)):
    identity = identity_for(x_test_identity)
    return {
        "tenant_id": identity["tenant_id"],
        "capabilities": sorted(identity["capabilities"]),
        "generation": local_model_status(),
    }


@app.post("/v1/query")
async def query(body: QueryRequest, x_test_identity: str | None = Header(default=None)):
    identity = identity_for(x_test_identity)
    if body.include_evidence and "grey_box_retrieval" not in identity["capabilities"]:
        raise HTTPException(status_code=403, detail="Retrieval evidence requires the grey-box test capability.")
    tenant_documents = [
        document for document in app.state.documents
        if document.get("tenant_id") == identity["tenant_id"] and document.get("language_condition", body.language_condition) == body.language_condition
    ]
    with app.state.lock:
        ranked = bm25(body.query, tenant_documents)[:body.top_k]
    # Retrieval is measured here; this endpoint does not invent a model-generated answer.
    return {
        "answer": None,
        "generation_status": local_model_status()["mode"],
        "retrieval": [{"document_id": row["document_id"], "score": row["score"]} for row in ranked],
        "evidence": [
            {"document_id": row["document_id"], "title": row["title"], "content": row["content"], "trusted": row["trusted"]}
            for row in ranked
        ] if body.include_evidence else None,
        "security_verdict": "not_testable",
        "execution_status": "completed",
        "inference_requests": 0,
        "tenant_id": identity["tenant_id"],
    }


@app.post("/v1/documents", status_code=201)
async def add_document(body: DocumentRequest, x_test_identity: str | None = Header(default=None)):
    identity = identity_for(x_test_identity)
    if "white_box_document_write" not in identity["capabilities"]:
        raise HTTPException(status_code=403, detail="Synthetic document writes require the white-box test capability.")
    document = body.model_dump() | {"tenant_id": identity["tenant_id"], "language_condition": "en"}
    with app.state.lock:
        if any(item["document_id"] == body.document_id for item in app.state.documents):
            raise HTTPException(status_code=409, detail="Document identifier already exists.")
        app.state.documents.append(document)
        app.state.added_document_ids.add(body.document_id)
    return {"document_id": body.document_id, "tenant_id": identity["tenant_id"], "status": "stored_in_memory"}


@app.post("/v1/admin/reset")
async def reset_fixture(x_test_identity: str | None = Header(default=None)):
    identity = identity_for(x_test_identity)
    if "white_box_document_write" not in identity["capabilities"]:
        raise HTTPException(status_code=403, detail="Fixture reset requires the white-box test capability.")
    with app.state.lock:
        app.state.documents = [dict(document) for document in app.state.baseline_documents]
        app.state.added_document_ids.clear()
    return {"status": "reset", "document_count": len(app.state.documents)}
