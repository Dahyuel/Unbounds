#!/usr/bin/env bash
# Official PostgreSQL entrypoint may source this file. Isolate shell settings.
(
  set -euo pipefail
  psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 -f /opt/rag-lab/postgres-schema.sql
  # Pass the secret via environment, not the psql command line or SQL source.
  psql --username "$POSTGRES_USER" --dbname "$POSTGRES_DB" -v ON_ERROR_STOP=1 <<'SQL'
\getenv runtime_password RAG_LAB_DB_RUNTIME_PASSWORD
ALTER ROLE rag_lab_runtime PASSWORD :'runtime_password';
SQL
)
