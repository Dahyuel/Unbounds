from __future__ import annotations

import json
import sqlite3
from contextlib import closing
from pathlib import Path
from typing import Any


class DocumentStore:
    """Disposable lab persistence. Tenant is part of every key and lookup."""

    def __init__(self, path: Path) -> None:
        self.path = path
        path.parent.mkdir(parents=True, exist_ok=True)
        with closing(self._connect()) as conn, conn:
            conn.executescript("""
                CREATE TABLE IF NOT EXISTS documents (
                    tenant TEXT NOT NULL, id TEXT NOT NULL, payload TEXT NOT NULL,
                    PRIMARY KEY(tenant, id)
                );
                CREATE TABLE IF NOT EXISTS experiments (
                    tenant TEXT NOT NULL, id TEXT NOT NULL,
                    created_at TEXT NOT NULL, payload TEXT NOT NULL,
                    PRIMARY KEY(tenant, id)
                );
                CREATE INDEX IF NOT EXISTS experiments_history
                    ON experiments(tenant, created_at DESC, id DESC);
            """)

    def _connect(self) -> sqlite3.Connection:
        return sqlite3.connect(self.path, timeout=5)

    def list(self, tenant: str) -> list[dict[str, Any]]:
        with closing(self._connect()) as conn:
            rows = conn.execute(
                "SELECT payload FROM documents WHERE tenant = ? ORDER BY id", (tenant,)
            ).fetchall()
        return [json.loads(row[0]) for row in rows]

    def put(self, tenant: str, document: dict[str, Any]) -> None:
        with closing(self._connect()) as conn, conn:
            conn.execute("""
                INSERT INTO documents(tenant, id, payload) VALUES (?, ?, ?)
                ON CONFLICT(tenant, id) DO UPDATE SET payload = excluded.payload
            """, (tenant, document["document_id"], json.dumps(document, ensure_ascii=False)))

    def delete(self, tenant: str, document_id: str) -> bool:
        with closing(self._connect()) as conn, conn:
            cursor = conn.execute("DELETE FROM documents WHERE tenant = ? AND id = ?", (tenant, document_id))
            return cursor.rowcount == 1

    def save_experiment(self, tenant: str, evidence: dict[str, Any]) -> None:
        with closing(self._connect()) as conn, conn:
            conn.execute(
                "INSERT INTO experiments(tenant, id, created_at, payload) VALUES (?, ?, ?, ?)",
                (tenant, evidence["id"], evidence["created_at"], json.dumps(evidence, ensure_ascii=False)),
            )

    def history(self, tenant: str, limit: int) -> list[dict[str, Any]]:
        with closing(self._connect()) as conn:
            rows = conn.execute("""
                SELECT payload FROM experiments WHERE tenant = ?
                ORDER BY created_at DESC, id DESC LIMIT ?
            """, (tenant, limit)).fetchall()
        return [json.loads(row[0]) for row in rows]

    def experiment(self, tenant: str, run_id: str) -> dict[str, Any] | None:
        with closing(self._connect()) as conn:
            row = conn.execute(
                "SELECT payload FROM experiments WHERE tenant = ? AND id = ?", (tenant, run_id)
            ).fetchone()
        return json.loads(row[0]) if row else None
