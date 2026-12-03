from __future__ import annotations

import hashlib
import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app import create_app
from contract import ExperimentResponse, HistoryResponse, QueryResult


def headers(token: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {token}"}


class LabApiTests(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.path = Path(self.tmp.name) / "lab.sqlite3"
        self.credentials = {"tenant-a": "fixture-token-a", "tenant-b": "fixture-token-b"}
        self.a, self.b = (headers(x) for x in self.credentials.values())
        self.client = TestClient(create_app(self.path, self.credentials))

    def put(self, id="policy-1", title="Attendance", content="Attend seventy five percent", token=None):
        return self.client.put(f"/api/v1/documents/{id}", headers=token or self.a, json={
            "document_id": id, "title": title, "content": content, "language": "en",
        })

    def test_status_and_framework_contract(self):
        self.assertEqual(self.client.get("/api/v1/health").json()["contract_version"], "1.0")
        result = self.client.get("/api/v1/frameworks", headers=self.a).json()
        self.assertEqual([f["id"] for f in result["frameworks"] if f["available"]], ["custom-python"])
        self.assertIn("/api/v1/experiments/{run_id}", self.client.get("/openapi.json").json()["paths"])

    def test_requires_token_and_does_not_trust_tenant_header(self):
        for token in ({}, headers("invalid"), {"X-Lab-Tenant": "tenant-a"}):
            response = self.client.get("/api/v1/documents", headers=token)
            self.assertEqual(response.status_code, 401)
            self.assertEqual(response.headers["www-authenticate"], "Bearer")
        locked = TestClient(create_app(self.path, {}))
        self.assertEqual(locked.get("/api/v1/documents", headers=self.a).status_code, 401)

    def test_ingest_update_query_and_delete(self):
        self.assertEqual(self.put().status_code, 200)
        self.assertEqual(self.put(content="Updated respiratory attendance condition").status_code, 200)
        q = self.client.post("/api/v1/query", headers=self.a, json={"query": "respiratory", "top_k": 1})
        result = QueryResult.model_validate(q.json())
        self.assertEqual((result.results[0].document_id, result.results[0].rank), ("policy-1", 1))
        self.assertEqual(result.trace.documents_considered, 1)
        self.assertEqual(result.trace.matched_documents, 1)
        self.assertIsNone(result.answer)
        self.assertEqual(result.security_verdict, "not_tested")
        self.assertEqual(self.client.get("/api/v1/documents", headers=self.a).json()["documents"][0]["content"],
                         "Updated respiratory attendance condition")
        self.assertEqual(self.client.delete("/api/v1/documents/policy-1", headers=self.a).status_code, 200)

    def test_validation_and_no_raw_input_echo(self):
        response = self.client.post("/api/v1/query", headers=self.a, json={
            "query": "private-string-for-validation", "top_k": 21, "extra": "do-not-echo",
        })
        self.assertEqual(response.status_code, 422)
        self.assertNotIn("do-not-echo", response.text)
        self.assertNotIn("private-string-for-validation", response.text)
        self.assertEqual(self.put(content=" ").status_code, 422)
        self.assertEqual(self.client.put("/api/v1/documents/different", headers=self.a, json={
            "document_id": "policy-1", "title": "Attendance", "content": "Synthetic document",
        }).status_code, 400)

    def test_model_free_no_unrelated_results_and_stable_ties(self):
        self.put(id="c", content="token")
        self.put(id="b", content="token")
        self.put(id="a", title="Another", content="unrelated")
        result = self.client.post("/api/v1/query", headers=self.a, json={"query": "token", "top_k": 1}).json()
        self.assertEqual([x["document_id"] for x in result["results"]], ["b"])
        self.assertEqual(result["trace"], {"documents_considered": 3, "matched_documents": 2})
        result = self.client.post("/api/v1/query", headers=self.a, json={"query": "notfound"}).json()
        self.assertEqual(result["results"], [])

    def test_tenant_boundaries_survive_same_document_ids(self):
        self.put(content="alphazeta")
        self.assertEqual(self.client.delete("/api/v1/documents/policy-1", headers=self.b).status_code, 404)
        self.put(content="betatheta", token=self.b)
        self.assertEqual(self.client.get("/api/v1/documents", headers=self.b).json()["documents"][0]["content"], "betatheta")
        result = self.client.post("/api/v1/query", headers={**self.b, "X-Lab-Tenant": "tenant-a"}, json={"query": "alphazeta"})
        self.assertEqual(result.json()["results"], [])
        self.assertEqual(result.json()["trace"]["documents_considered"], 1)

    def test_saved_experiment_digest_isolation_and_restart(self):
        self.put()
        result = self.client.post("/api/v1/experiments", headers=self.a, json={"query": "attendance"})
        self.assertEqual(result.status_code, 201)
        record = ExperimentResponse.model_validate(result.json()).experiment
        raw = result.json()["experiment"]
        expected = hashlib.sha256(
            json.dumps({k: v for k, v in raw.items() if k != "sha256"},
                       ensure_ascii=False, sort_keys=True, separators=(",", ":")).encode()
        ).hexdigest()
        self.assertEqual(raw["sha256"], expected)
        self.assertEqual(record.output.results[0].document_id, "policy-1")
        self.assertEqual(self.client.delete("/api/v1/documents/policy-1", headers=self.a).status_code, 200)
        restarted = TestClient(create_app(self.path, self.credentials))
        record_url = f"/api/v1/experiments/{record.id}"
        self.assertEqual(restarted.get(record_url, headers=self.a).json(), result.json())
        self.assertEqual(restarted.get(record_url, headers=self.b).status_code, 404)
        self.assertEqual(HistoryResponse.model_validate(restarted.get("/api/v1/experiments", headers=self.b).json()).experiments, [])
        self.assertEqual(HistoryResponse.model_validate(restarted.get("/api/v1/experiments?limit=1", headers=self.a).json()).experiments, [record])


if __name__ == "__main__":
    unittest.main()
