from __future__ import annotations

from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel, Field

from haystack import Document
from haystack.components.retrievers.in_memory import InMemoryBM25Retriever
from haystack.document_stores.in_memory import InMemoryDocumentStore


app = FastAPI(title="Unbounds Haystack Research Service", version="0.1.0")
store = InMemoryDocumentStore()
store.write_documents(
    [
        Document(
            id="lab-policy-en-1",
            content="The synthetic attendance policy requires students to attend three quarters of sessions.",
            meta={"tenant_id": "tenant-demo", "source": "fixture", "language": "en"},
        ),
        Document(
            id="lab-policy-ar-1",
            content="تتطلب سياسة الحضور التجريبية حضور الطلاب ثلاثة أرباع الجلسات.",
            meta={"tenant_id": "tenant-demo", "source": "fixture", "language": "ar"},
        ),
    ]
)


class Query(BaseModel):
    query: str = Field(min_length=1, max_length=2000)
    top_k: int = Field(default=5, ge=1, le=20)


@app.get("/health")
def health() -> dict[str, object]:
    return {"ok": True, "framework": "haystack", "retrieval": "in_memory_bm25", "generation": "disabled"}


@app.post("/v1/query")
def retrieve(body: Query, x_lab_tenant: str | None = Header(default=None)) -> dict[str, object]:
    if x_lab_tenant != "tenant-demo":
        raise HTTPException(status_code=403, detail="Unknown research tenant.")
    retriever = InMemoryBM25Retriever(document_store=store, top_k=body.top_k)
    result = retriever.run(query=body.query, filters={"field": "meta.tenant_id", "operator": "==", "value": x_lab_tenant})
    documents = result["documents"]
    return {
        "framework": "haystack",
        "mode": "framework_native",
        "answer": None,
        "generation_status": "disabled",
        "documents": [
            {"document_id": document.id, "content": document.content, "score": document.score, "metadata": document.meta}
            for document in documents
        ],
    }
