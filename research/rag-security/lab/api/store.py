from __future__ import annotations

import hashlib
import json
import sqlite3
from contextlib import closing
from datetime import datetime, timezone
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
                CREATE TABLE IF NOT EXISTS document_versions (
                    tenant TEXT NOT NULL, id TEXT NOT NULL, version INTEGER NOT NULL,
                    created_at TEXT NOT NULL, sha256 TEXT NOT NULL, payload TEXT NOT NULL,
                    PRIMARY KEY(tenant, id, version)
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

    def list_selected(self, tenant: str, ids: tuple[str, ...]) -> list[dict[str, Any]]:
        if not ids:
            return []
        placeholders = ",".join("?" for _ in ids)
        with closing(self._connect()) as conn:
            rows = conn.execute(
                f"SELECT payload FROM documents WHERE tenant = ? AND id IN ({placeholders}) ORDER BY id",
                (tenant, *ids),
            ).fetchall()
        return [json.loads(row[0]) for row in rows]

    def put(self, tenant: str, document: dict[str, Any]) -> int:
        document_id = document["document_id"]
        payload = json.dumps(document, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
        with closing(self._connect()) as conn, conn:
            # Avoid lost version numbers when two updates reach the same key concurrently.
            conn.execute("BEGIN IMMEDIATE")
            live = conn.execute(
                "SELECT payload FROM documents WHERE tenant = ? AND id = ?", (tenant, document_id)
            ).fetchone()
            latest = conn.execute("""
                SELECT version FROM document_versions WHERE tenant = ? AND id = ?
                ORDER BY version DESC LIMIT 1
            """, (tenant, document_id)).fetchone()
            if latest and live and json.loads(live[0]) == document:
                return latest[0]

            def append_version(version: int, text: str, *, migrated: bool = False) -> None:
                conn.execute("""
                    INSERT INTO document_versions(tenant, id, version, created_at, sha256, payload)
                    VALUES (?, ?, ?, ?, ?, ?)
                """, (tenant, document_id, version,
                      "unrecorded" if migrated else datetime.now(timezone.utc).isoformat().replace("+00:00", "Z"),
                      hashlib.sha256(text.encode()).hexdigest(), text))

            # Existing milestone-1 databases have live documents, but no revision records.
            if live and not latest:
                previous = json.dumps(json.loads(live[0]), sort_keys=True, separators=(",", ":"), ensure_ascii=False)
                append_version(1, previous, migrated=True)
                latest = (1,)
                if previous == payload:
                    return 1
            version = latest[0] + 1 if latest else 1
            append_version(version, payload)
            conn.execute("""
                INSERT INTO documents(tenant, id, payload) VALUES (?, ?, ?)
                ON CONFLICT(tenant, id) DO UPDATE SET payload = excluded.payload
            """, (tenant, document_id, payload))
            return version

    def versions(self, tenant: str, document_id: str, limit: int) -> list[dict[str, Any]]:
        with closing(self._connect()) as conn:
            rows = conn.execute("""
                SELECT version, created_at, sha256, payload FROM document_versions
                WHERE tenant = ? AND id = ? ORDER BY version DESC LIMIT ?
            """, (tenant, document_id, limit)).fetchall()
            if not rows:
                live = conn.execute(
                    "SELECT payload FROM documents WHERE tenant = ? AND id = ?", (tenant, document_id)
                ).fetchone()
                if live:
                    payload = json.loads(live[0])
                    # Legacy rows did not record a write time. Do not synthesize one.
                    digest = hashlib.sha256(json.dumps(payload, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()).hexdigest()
                    return [{"version": 1, "created_at": "unrecorded", "sha256": digest, "document": payload}]
        return [{"version": v, "created_at": date, "sha256": digest, "document": json.loads(payload)}
                for v, date, digest, payload in rows]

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
