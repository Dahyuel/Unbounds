"""Disposable PostgreSQL runtime-role contract check. Never run against production."""

from __future__ import annotations

import os
from uuid import uuid4

import psycopg
from fastapi.testclient import TestClient

from app import build_from_env


def main():
    dsn = os.environ["RAG_LAB_POSTGRES_DSN"]
    nonce = uuid4().hex
    tenant_a, tenant_b = f"test-a-{nonce}", f"test-b-{nonce}"
    os.environ["RAG_LAB_TENANT_TOKENS"] = f'{{"{tenant_a}":"check-a","{tenant_b}":"check-b"}}'
    os.environ["RAG_LAB_STORAGE"] = "postgres"
    api = TestClient(build_from_env())
    a = {"Authorization": "Bearer check-a"}
    b = {"Authorization": "Bearer check-b"}
    doc_id = "document"
    path = f"/api/v1/documents/{doc_id}"
    doc = {"document_id": doc_id, "title": "Synthetic example", "content": "fixture marker"}
    assert api.put(path, headers=a, json=doc).json()["version"] == 1
    assert api.put(path, headers=a, json=doc).json()["version"] == 1
    assert api.put(path, headers=a, json={**doc, "content": "revised marker"}).json()["version"] == 2
    assert api.get(path + "/versions", headers=b).status_code == 404
    assert api.get(path + "/versions", headers=a).json()["versions"][0]["version"] == 2

    saved = api.post("/api/v1/experiments", headers=a, json={"query": "marker"})
    assert saved.status_code == 201, saved.text
    item = saved.json()["experiment"]
    assert item["output"]["results"][0]["document_id"] == doc_id
    assert api.get(f"/api/v1/experiments/{item['id']}", headers=b).status_code == 404
    assert TestClient(build_from_env()).get(f"/api/v1/experiments/{item['id']}", headers=a).json() == saved.json()

    with psycopg.connect(dsn, connect_timeout=5) as conn:
        runtime = conn.execute("SELECT current_user, rolsuper, rolbypassrls FROM pg_roles WHERE rolname = current_user").fetchone()
        assert runtime == ("rag_lab_runtime", False, False)
        assert conn.execute("SELECT count(*) FROM rag_lab.documents").fetchone() == (0,)
        conn.execute("SELECT set_config('unbounds.tenant_id', %s, true)", (tenant_a,))
        assert conn.execute("SELECT tenant FROM rag_lab.documents").fetchall() == [(tenant_a,)]
        conn.execute("SELECT set_config('unbounds.tenant_id', %s, true)", (tenant_b,))
        assert conn.execute("SELECT count(*) FROM rag_lab.documents").fetchone() == (0,)
    assert api.delete(path, headers=a).status_code == 200
    print("PASS PostgreSQL adapter, runtime-role RLS, tenant isolation, saved-run persistence")


if __name__ == "__main__":
    main()
