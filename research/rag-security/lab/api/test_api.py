import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from fastapi.testclient import TestClient


class LabApiTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory()
        patcher = patch.dict(os.environ, {
            "RAG_LAB_TOKEN": "test-token", "RAG_LAB_TENANT": "tenant-a",
            "RAG_LAB_DATA": str(Path(self.temp.name) / "documents.json"),
        })
        patcher.start()
        self.addCleanup(patcher.stop)
        import importlib
        import app as module
        importlib.reload(module)
        self.client = TestClient(module.app)
        self.headers = {"Authorization": "Bearer test-token"}

    def tearDown(self):
        self.temp.cleanup()

    def test_requires_token(self):
        self.assertEqual(self.client.get("/api/v1/frameworks").status_code, 401)

    def test_store_update_query_and_delete(self):
        row = {"document_id": "policy-1", "title": "Attendance", "content": "Attend seventy five percent", "language": "en"}
        self.assertEqual(self.client.put("/api/v1/documents/policy-1", json=row, headers=self.headers).status_code, 200)
        result = self.client.post("/api/v1/query", json={"query": "attendance", "top_k": 3}, headers=self.headers).json()
        self.assertEqual(result["results"][0]["document_id"], "policy-1")
        self.assertEqual(self.client.delete("/api/v1/documents/policy-1", headers=self.headers).status_code, 200)


if __name__ == "__main__":
    unittest.main()
