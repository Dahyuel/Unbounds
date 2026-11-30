from __future__ import annotations

import json
import os
from pathlib import Path
from threading import RLock
from typing import Any


class DocumentStore:
    """Small JSON development store, partitioned by a configured tenant."""

    def __init__(self, path: Path):
        self.path = path
        self.lock = RLock()
        self.path.parent.mkdir(parents=True, exist_ok=True)
        if not self.path.exists():
            self.path.write_text("{}", encoding="utf-8")

    def list(self, tenant_id: str) -> list[dict[str, Any]]:
        with self.lock:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            return list(data.get(tenant_id, {}).values())

    def put(self, tenant_id: str, document: dict[str, Any]) -> None:
        with self.lock:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            docs = data.setdefault(tenant_id, {})
            docs[document["document_id"]] = document
            self.path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")

    def delete(self, tenant_id: str, document_id: str) -> bool:
        with self.lock:
            data = json.loads(self.path.read_text(encoding="utf-8"))
            docs = data.get(tenant_id, {})
            if document_id not in docs:
                return False
            del docs[document_id]
            self.path.write_text(json.dumps(data, ensure_ascii=False, indent=2), encoding="utf-8")
            return True


DATA_PATH = Path(os.getenv("RAG_LAB_DATA", "research/rag-security/lab/data/documents.json"))
