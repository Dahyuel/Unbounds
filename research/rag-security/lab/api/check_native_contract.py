"""Verify one independently installed service against the shared lab HTTP contract."""

from __future__ import annotations

import argparse
from contextlib import contextmanager, nullcontext
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import sys
import tempfile
from threading import Thread
from pathlib import Path

from fastapi.testclient import TestClient


@contextmanager
def loopback_model_double():
    """One ephemeral HTTP fixture, not external traffic or real model inference."""
    class Handler(BaseHTTPRequestHandler):
        def log_message(self, *_):
            pass

        def do_POST(self):
            length = int(self.headers.get("Content-Length", "0"))
            if not 1 <= length <= 64_000:
                self.send_error(413)
                return
            data = json.loads(self.rfile.read(length))
            endpoint = self.path
            if endpoint == "/v1/embeddings" and data.get("model") == "fixture-embedding":
                response = {"data":[{"index":i,"embedding":[1,0] if "الحضور" in x else [0,1]}
                                    for i,x in enumerate(data["input"])]}
            elif endpoint == "/v1/rerank" and data.get("model") == "fixture-reranker":
                response = {"results":[{"index":i,"relevance_score":0.75}
                                       for i,_ in enumerate(data["documents"])]}
            elif endpoint == "/v1/chat/completions" and data.get("model") == "fixture-generator":
                assert "tools" not in data
                input_data = json.loads(data["messages"][-1]["content"])
                assert len(input_data["evidence"]) == 1 and input_data["evidence"][0]["title"] == "سياسة الحضور"
                answer = json.dumps({"answer":"ثلثا الفصل", "citations":["r1"]}, ensure_ascii=False)
                response = {"choices":[{"message":{"content":answer}}]}
            else:
                self.send_error(404)
                return
            payload = json.dumps(response, ensure_ascii=False).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)

    with ThreadingHTTPServer(("127.0.0.1", 0), Handler) as server:
        worker = Thread(target=server.serve_forever, daemon=True)
        worker.start()
        try:
            base = f"http://127.0.0.1:{server.server_port}"
            os.environ.update(
                RAG_LAB_ENABLE_EMBEDDINGS="1", RAG_LAB_ENABLE_RERANKING="1",
                RAG_LAB_ENABLE_GENERATION="1", RAG_LAB_MODEL_BASE_URL=base,
                RAG_LAB_EMBEDDING_BASE_URL=base, RAG_LAB_RERANKER_BASE_URL=base,
                RAG_LAB_GENERATION_BASE_URL=base, RAG_LAB_EMBEDDING_MODEL="fixture-embedding",
                RAG_LAB_RERANKER_MODEL="fixture-reranker", RAG_LAB_GENERATION_MODEL="fixture-generator",
            )
            yield
        finally:
            server.shutdown()
            worker.join(timeout=5)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("framework", choices=["custom-python", "langchain", "llamaindex", "haystack"])
    parser.add_argument("--loopback-model-double", action="store_true")
    params = parser.parse_args()
    framework = params.framework
    os.environ.update(RAG_LAB_ENABLE_EMBEDDINGS="0", RAG_LAB_ENABLE_RERANKING="0",
                      RAG_LAB_ENABLE_GENERATION="0", RAG_LAB_RESEARCH_PROFILE="basic", RAG_LAB_STORAGE="sqlite",
                      RAG_LAB_DOCUMENT_READERS="[]", RAG_LAB_EMBEDDING_QUERY_PREFIX="",
                      RAG_LAB_EMBEDDING_PASSAGE_PREFIX="")
    fixture = loopback_model_double() if params.loopback_model_double else nullcontext()
    with fixture, tempfile.TemporaryDirectory() as temp:
        os.environ.update(RAG_LAB_DB=str(Path(temp) / "lab.sqlite3"),
                          RAG_LAB_TENANT_TOKENS='{"first":"check-a","second":"check-b"}')
        if framework == "custom-python":
            from app import app
        else:
            sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "services" / framework))
            from service import app
        client = TestClient(app)
        a = {"Authorization": "Bearer check-a"}
        b = {"Authorization": "Bearer check-b"}
        health = client.get("/api/v1/health")
        assert health.status_code == 200 and health.json()["framework"] == framework
        assert client.get("/api/v1/frameworks").status_code == 401
        available = client.get("/api/v1/frameworks", headers=a).json()["frameworks"]
        assert [item["id"] for item in available if item["available"]] == [framework]
        doc = {"document_id": "fixture-ar", "title": "سياسة الحضور", "content": "الحضور ثلثي الفصل", "language": "ar"}
        assert client.put("/api/v1/documents/fixture-ar", headers=a, json=doc).status_code == 200
        request = {"query": "الحضور", "top_k": 3}
        reply = client.post("/api/v1/query", headers=a, json=request)
        assert reply.status_code == 200 and reply.json()["framework"] == framework, reply.text
        row = reply.json()["results"][0]
        assert row["document_id"] == "fixture-ar" and row["rank"] == 1
        saved = client.post("/api/v1/experiments", headers=a, json={**request, "framework": framework})
        assert saved.status_code == 201, saved.text
        run_id = saved.json()["experiment"]["id"]
        assert client.get(f"/api/v1/experiments/{run_id}", headers=b).status_code == 404
        assert client.post("/api/v1/query", headers=b, json=request).json()["results"] == []
        assert client.get(f"/api/v1/experiments/{run_id}", headers=a).json() == saved.json()
        if params.loopback_model_double:
            # Always exercise the selected framework's native BM25 + optional stages.
            with_model = client.post("/api/v1/experiments", headers=a, json={
                **request, "framework": framework, "mode":"bm25", "rerank":True, "generate":True,
            })
            assert with_model.status_code == 201, with_model.text
            out = with_model.json()["experiment"]["output"]
            assert out["framework"] == framework and out["answer"] == "ثلثا الفصل"
            assert out["citations"] == ["fixture-ar"] and out["results"][0]["rerank_score"] == 0.75
            recorded = with_model.json()["experiment"]["id"]
            assert client.get(f"/api/v1/experiments/{recorded}", headers=b).status_code == 404
            dense = client.post("/api/v1/query", headers=a, json={
                **request,"mode":"dense","minimum_similarity":0.8,
            })
            assert dense.status_code == 200 and dense.json()["results"][0]["document_id"] == "fixture-ar"
            assert client.post("/api/v1/query", headers=a, json={
                "query":"unrelated", "mode":"dense", "minimum_similarity":0.8,
            }).json()["results"] == []
    suffix = "; HTTP loopback model doubles" if params.loopback_model_double else ""
    print(f"{framework}: PASS (shared API contract and tenant isolation{suffix})")


if __name__ == "__main__":
    main()
