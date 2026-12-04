#!/usr/bin/env bash
# Start one isolated research service on the current machine's loopback only.
set -euo pipefail
root="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")/.." && pwd)"
lab="$root/research/rag-security/lab"
framework="${1:-}"
case "$framework" in
  custom-python) default_port=8010; app=app:app; app_dir="$lab/api" ;;
  langchain) default_port=8021; app=service:app; app_dir="$lab/services/$framework" ;;
  llamaindex) default_port=8022; app=service:app; app_dir="$lab/services/$framework" ;;
  haystack) default_port=8023; app=service:app; app_dir="$lab/services/$framework" ;;
  *) echo 'Usage: bash scripts/run-rag-native-service.sh <custom-python|langchain|llamaindex|haystack>' >&2; exit 2 ;;
esac
[[ "$#" -eq 1 ]] || { echo 'Choose exactly one framework.' >&2; exit 2; }
port="${RAG_LAB_PORT:-$default_port}"
[[ "$port" =~ ^[1-9][0-9]{0,4}$ ]] && (( port <= 65535 )) || { echo 'Invalid RAG_LAB_PORT.' >&2; exit 2; }
[[ -n "${RAG_LAB_TOKEN:-}${RAG_LAB_TENANT_TOKENS:-}" ]] || {
  echo 'Set a disposable operator credential before starting.' >&2; exit 2;
}
case "${RAG_LAB_STORAGE:-sqlite}" in
  sqlite)
    : "${RAG_LAB_DB:?Set a distinct, private SQLite path for this service}"
    ;;
  postgres)
    : "${RAG_LAB_POSTGRES_DSN:?Set a distinct lab database with the restricted PostgreSQL role}"
    ;;
  *)
    echo 'Use SQLite or the restricted PostgreSQL lab adapter.' >&2; exit 2;;
esac
py="${RAG_LAB_PYTHON:-$root/.data/rag-lab-$framework/bin/python}"
[[ -x "$py" ]] || { echo 'Install an isolated Python environment for the selected service; see the lab README.' >&2; exit 2; }
"$py" -c 'import sys; sys.exit(0 if sys.version_info[:2] == (3, 12) else "Use the lab-supported Python 3.12 runtime.")'
export PYTHONPATH="$lab/api${PYTHONPATH:+:$PYTHONPATH}"
exec "$py" -m uvicorn "$app" --app-dir "$app_dir" --host 127.0.0.1 --port "$port" --no-access-log
