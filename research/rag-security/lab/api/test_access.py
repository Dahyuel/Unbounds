import json
import tempfile
import unittest
from pathlib import Path

from fastapi.testclient import TestClient

from app import create_app

API = "/api/v1"
OPERATORS = {"a": "operator-a", "b": "operator-b"}


def auth(token):
    return {"Authorization": f"Bearer {token}"}


class ScopedReaderTest(unittest.TestCase):
    def setUp(self):
        directory = tempfile.TemporaryDirectory()
        self.addCleanup(directory.cleanup)
        self.path = Path(directory.name) / "db"
        self.grant = {"tenant": "a", "document_ids": ["allowed"], "token": "synthetic-reader"}
        self.reader = auth(self.grant["token"])
        self.client = TestClient(create_app(self.path, OPERATORS, reader_configuration=json.dumps([self.grant])))
        for doc_id, text, token in (
            ("allowed", "quantum allowed", "operator-a"),
            ("hidden", "quantum hidden", "operator-a"),
            ("allowed", "quantum another tenant", "operator-b"),
        ):
            self.assertEqual(self.client.put(f"{API}/documents/{doc_id}", headers=auth(token), json={
                "document_id": doc_id, "title": "Synthetic fixture", "content": text,
            }).status_code, 200)

    def test_grants_filter_list_and_ranking_before_trace(self):
        docs = self.client.get(f"{API}/documents", headers={**self.reader, "X-Lab-Tenant": "b"}).json()["documents"]
        self.assertEqual([d["content"] for d in docs], ["quantum allowed"])
        for fields in ({}, {"chunk_chars": 120, "chunk_overlap": 12}):
            response = self.client.post(f"{API}/query", headers=self.reader, json={"query": "quantum", **fields})
            self.assertEqual(response.status_code, 200)
            result = response.json()
            self.assertEqual([d["document_id"] for d in result["results"]], ["allowed"])
            self.assertEqual(result["trace"]["documents_considered"], 1)
            self.assertNotIn("hidden", response.text)
        self.client.delete(f"{API}/documents/allowed", headers=auth("operator-a"))
        self.assertEqual(self.client.get(f"{API}/documents", headers=self.reader).json()["documents"], [])

    def test_readers_cannot_write_or_reach_historical_evidence(self):
        saved = self.client.post(f"{API}/experiments", headers=auth("operator-a"), json={"query": "quantum"})
        self.assertEqual(saved.status_code, 201)
        run = saved.json()["experiment"]["id"]
        for method, path, kwargs in [
            ("get", f"/experiments/{run}", {}),
            ("get", "/experiments", {}),
            ("post", "/experiments", {"json": {"query": "quantum"}}),
            ("get", "/documents/allowed/versions", {}),
            ("get", "/documents/hidden/versions", {}),
            ("delete", "/documents/allowed", {}),
            ("put", "/documents/allowed", {"json": {"document_id": "allowed", "title": "Synthetic", "content": "replace"}}),
            ("post", "/documents/import", {"json": {"document_id": "allowed", "title": "Synthetic", "filename": "test.txt", "content_base64": "dGVzdA=="}}),
        ]:
            with self.subTest(path=path, method=method):
                self.assertEqual(self.client.request(method, API + path, headers=self.reader, **kwargs).status_code, 403)

    def test_invalid_grants_fail_closed_without_echoing_tokens(self):
        for raw in ("not json", "{}", json.dumps([self.grant, self.grant]), *[
            json.dumps([{**self.grant, **change}]) for change in (
                {"tenant": "unknown"}, {"document_ids": []}, {"document_ids": ["../bad"]},
                {"token": "operator-a"}, {"document_ids": ["allowed", "allowed"]},
            )
        ]):
            with self.assertRaisesRegex(ValueError, r"^Invalid RAG_LAB_DOCUMENT_READERS configuration\.$"):
                create_app(self.path, OPERATORS, reader_configuration=raw)
        restarted = TestClient(create_app(self.path, OPERATORS))
        self.assertEqual(restarted.get(f"{API}/documents", headers=self.reader).status_code, 401)
