"""Verify one independently installed service against the shared lab HTTP contract."""

from __future__ import annotations

import argparse
import os
import sys
import tempfile
from pathlib import Path

from fastapi.testclient import TestClient


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("framework", choices=["custom-python", "langchain", "llamaindex", "haystack"])
    framework = parser.parse_args().framework
    with tempfile.TemporaryDirectory() as temp:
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
    print(f"{framework}: PASS (shared API contract and tenant isolation)")


if __name__ == "__main__":
    main()
