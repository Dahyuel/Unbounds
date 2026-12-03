"""Optional PostgreSQL persistence adapter for the synthetic research lab.

The database schema and runtime role are provisioned separately; this module
never creates schema, downloads dependencies, or connects at import time.
"""
from __future__ import annotations

import hashlib
import json
import os
from typing import Any

TENANT_SETTING = "unbounds.tenant_id"


class PostgresStore:
    """Tenant-scoped JSONB store using a least-privilege PostgreSQL role.

    Supply a DSN explicitly or set ``RAG_LAB_POSTGRES_DSN``. Every operation
    opens a short-lived Psycopg connection, begins a transaction, sets the
    tenant context transaction-locally, and also predicates SQL by tenant.
    """

    def __init__(self, dsn: str | None = None) -> None:
        self._dsn = dsn or os.environ.get("RAG_LAB_POSTGRES_DSN")
        if not self._dsn:
            raise ValueError("RAG_LAB_POSTGRES_DSN is required for PostgreSQL storage.")

    def _connect(self):
        # Lazy import keeps SQLite-only deployments independent of psycopg.
        try:
            import psycopg
        except ImportError as exc:  # pragma: no cover - environment-specific
            raise RuntimeError("Install api/requirements-postgres.txt to use PostgreSQL.") from exc
        return psycopg.connect(self._dsn, connect_timeout=5)

    @staticmethod
    def _json(value: Any) -> Any:
        from psycopg.types.json import Jsonb
        return Jsonb(value, dumps=lambda obj: json.dumps(obj, ensure_ascii=False, separators=(",", ":")))

    def _tenant(self, conn: Any, tenant: str) -> None:
        if not isinstance(tenant, str) or not tenant:
            raise ValueError("tenant must be a non-empty string")
        # set_config(..., true) is equivalent to SET LOCAL, but allows a bound
        # parameter and is automatically cleared at transaction end.
        conn.execute("SELECT set_config(%s, %s, true)", (TENANT_SETTING, tenant))

    def list(self, tenant: str) -> list[dict[str, Any]]:
        with self._connect() as conn:
            self._tenant(conn, tenant)
            rows = conn.execute(
                "SELECT payload FROM rag_lab.documents WHERE tenant = %s ORDER BY id", (tenant,)
            ).fetchall()
        return [row[0] for row in rows]

    def list_selected(self, tenant: str, ids: tuple[str, ...]) -> list[dict[str, Any]]:
        if not ids:
            return []
        with self._connect() as conn:
            self._tenant(conn, tenant)
            rows = conn.execute(
                "SELECT payload FROM rag_lab.documents WHERE tenant = %s AND id = ANY(%s) ORDER BY id",
                (tenant, list(ids)),
            ).fetchall()
        return [row[0] for row in rows]

    def put(self, tenant: str, document: dict[str, Any]) -> int:
        document_id = document["document_id"]
        payload = json.dumps(document, ensure_ascii=False, sort_keys=True, separators=(",", ":"))
        digest = hashlib.sha256(payload.encode("utf-8")).hexdigest()
        with self._connect() as conn:
            self._tenant(conn, tenant)
            # Serialize writes to this tenant/document pair, including first
            # insert races, so version numbers remain monotonic.
            conn.execute(
                "SELECT pg_advisory_xact_lock(hashtextextended(%s, 0))",
                (tenant + "\x1f" + str(document_id),),
            )
            row = conn.execute(
                "SELECT COALESCE(MAX(version), 0) FROM rag_lab.document_versions "
                "WHERE tenant = %s AND id = %s",
                (tenant, document_id),
            ).fetchone()
            latest = int(row[0])
            live = conn.execute(
                "SELECT payload FROM rag_lab.documents WHERE tenant = %s AND id = %s",
                (tenant, document_id),
            ).fetchone()
            if latest and live and live[0] == document:
                return latest
            version = latest + 1
            conn.execute(
                "INSERT INTO rag_lab.documents(tenant, id, payload) VALUES (%s, %s, %s) "
                "ON CONFLICT (tenant, id) DO UPDATE SET payload = EXCLUDED.payload",
                (tenant, document_id, self._json(document)),
            )
            conn.execute(
                "INSERT INTO rag_lab.document_versions(tenant, id, version, created_at, sha256, payload) "
                "VALUES (%s, %s, %s, clock_timestamp(), %s, %s)",
                (tenant, document_id, version, digest, self._json(document)),
            )
        return version

    def delete(self, tenant: str, document_id: str) -> bool:
        with self._connect() as conn:
            self._tenant(conn, tenant)
            cursor = conn.execute(
                "DELETE FROM rag_lab.documents WHERE tenant = %s AND id = %s", (tenant, document_id)
            )
            return cursor.rowcount == 1

    def versions(self, tenant: str, document_id: str, limit: int) -> list[dict[str, Any]]:
        limit = self._limit(limit)
        with self._connect() as conn:
            self._tenant(conn, tenant)
            rows = conn.execute(
                "SELECT version, created_at, sha256, payload FROM rag_lab.document_versions "
                "WHERE tenant = %s AND id = %s ORDER BY version DESC LIMIT %s",
                (tenant, document_id, limit),
            ).fetchall()
        return [dict(version=row[0], created_at=row[1].isoformat().replace("+00:00", "Z"),
                     sha256=row[2], document=row[3]) for row in rows]

    def save_experiment(self, tenant: str, record: dict[str, Any]) -> None:
        with self._connect() as conn:
            self._tenant(conn, tenant)
            conn.execute(
                "INSERT INTO rag_lab.experiments(tenant, id, created_at, payload) "
                "VALUES (%s, %s, %s, %s)",
                (tenant, record["id"], record["created_at"], self._json(record)),
            )

    def history(self, tenant: str, limit: int) -> list[dict[str, Any]]:
        limit = self._limit(limit)
        with self._connect() as conn:
            self._tenant(conn, tenant)
            rows = conn.execute(
                "SELECT payload FROM rag_lab.experiments WHERE tenant = %s "
                "ORDER BY created_at DESC, id DESC LIMIT %s", (tenant, limit)
            ).fetchall()
        return [row[0] for row in rows]

    def experiment(self, tenant: str, run_id: str) -> dict[str, Any] | None:
        with self._connect() as conn:
            self._tenant(conn, tenant)
            row = conn.execute(
                "SELECT payload FROM rag_lab.experiments WHERE tenant = %s AND id = %s",
                (tenant, run_id),
            ).fetchone()
        return row[0] if row else None

    @staticmethod
    def _limit(value: int) -> int:
        if isinstance(value, bool) or not isinstance(value, int) or value < 1 or value > 1000:
            raise ValueError("limit must be an integer between 1 and 1000")
        return value
