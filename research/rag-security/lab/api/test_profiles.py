from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from fastapi.testclient import TestClient

from app import create_app

ROOT = "/api/v1"
TOKEN = {"Authorization": "Bearer fixture"}


class NeverUsed:
    def embed(self, _):
        raise AssertionError("hardened profile must not invoke models")

    def rerank(self, *_):
        raise AssertionError("hardened profile must not invoke models")

    def generate(self, *_, **__):
        raise AssertionError("hardened profile must not invoke models")


class ProfilesTest(unittest.TestCase):
    def setUp(self):
        workspace = TemporaryDirectory()
        self.addCleanup(workspace.cleanup)
        self.path = Path(workspace.name) / "db"
        self.keys = {"demo": "fixture"}

    def test_hardened_back_end_enforces_switches(self):
        model = NeverUsed()
        hardened = TestClient(create_app(self.path, self.keys, profile_name="hardened",
                                         embedding_provider=model, reranking_provider=model, generation_provider=model))
        caps = hardened.get(ROOT + "/frameworks", headers=TOKEN).json()
        self.assertEqual(caps["research_profile"]["name"], "hardened")
        self.assertNotIn("generation", caps)
        self.assertNotIn("reranking", caps)
        self.assertEqual(caps["frameworks"][0]["retrieval"], ["bm25"])
        self.assertEqual(hardened.get(ROOT + "/documents").status_code, 401)
        self.assertEqual(hardened.post(ROOT + "/query", headers=TOKEN, json={"query": "ordinary"}).status_code, 200)
        for opts in ({"rerank": True}, {"generate": True}, {"mode": "dense"}, {"mode": "hybrid"}):
            self.assertEqual(hardened.post(ROOT + "/query", headers=TOKEN, json={"query": "ordinary", **opts}).status_code, 403)
        saved = hardened.post(ROOT + "/experiments", headers=TOKEN, json={"query": "ordinary", "generate": True})
        self.assertEqual(saved.status_code, 403)
        self.assertEqual(hardened.get(ROOT + "/experiments", headers=TOKEN).json()["experiments"], [])
        self.assertEqual(hardened.post(ROOT + "/documents/import", headers=TOKEN, json={
            "document_id":"d1", "title":"Example", "filename":"doc.txt", "content_base64":"dGVzdA==",
        }).status_code, 403)

    def test_standard_caps_queries_and_does_not_change_tenant_access(self):
        client = TestClient(create_app(self.path, self.keys, profile_name="standard"))
        self.assertEqual(client.post(ROOT + "/query", headers=TOKEN, json={"query": "a" * 1001}).status_code, 422)
        self.assertEqual(client.post(ROOT + "/query", headers=TOKEN, json={"query": "a", "top_k": 11}).status_code, 422)
        self.assertEqual(client.post(ROOT + "/query", headers=TOKEN, json={"query": "a", "top_k": 10}).status_code, 200)
        self.assertEqual(client.post(ROOT + "/query", json={"query": "a"}).status_code, 401)

    def test_unknown_profile_fails_at_startup(self):
        with self.assertRaisesRegex(ValueError, "RAG_LAB_RESEARCH_PROFILE"):
            create_app(self.path, self.keys, profile_name="unknown")

    def test_dense_prefixes_are_in_model_inputs_and_evidence(self):
        class Capture:
            calls = []

            def embed(self, texts):
                self.calls.append(list(texts))
                return [[1.0, 0.0] for _ in texts]

        provider = Capture()
        client = TestClient(create_app(self.path, self.keys, embedding_provider=provider,
                                       embedding_model="fixture", query_prefix="query: ", passage_prefix="passage: "))
        client.put(ROOT + "/documents/d1", headers=TOKEN, json={
            "document_id":"d1", "title":"Example", "content":"Text",
        })
        response = client.post(ROOT + "/query", headers=TOKEN, json={"query": "ordinary", "mode": "dense"})
        self.assertEqual(response.status_code, 200)
        self.assertEqual(provider.calls, [["query: ordinary"], ["passage: Example\nText"]])
        self.assertEqual(response.json()["embedding_prefixes"], {"query": "query: ", "passage": "passage: "})
        with self.assertRaisesRegex(ValueError, "Embedding prefixes"):
            create_app(self.path, self.keys, query_prefix="\n")
