#!/usr/bin/env bash
# Run API, dashboard and smoke probe in one network namespace.
set -euo pipefail
cd "$(dirname "$0")/.."
PYTHON="${LAB_PYTHON:-python3.12}"
NODE="${LAB_NODE:-node}"
API_PORT="${LAB_API_PORT:-8010}"
WEB_PORT="${LAB_WEB_PORT:-3004}"
TMP="$(mktemp -d)"
api_pid= web_pid=
cleanup() {
  local code=$?
  if (( code )); then
    for log in "$TMP/api.log" "$TMP/web.log"; do
      if [[ -f "$log" ]]; then printf '\n--- %s ---\n' "${log##*/}"; tail -25 "$log"; fi
    done
  fi
  for pid in "$api_pid" "$web_pid"; do
    if [[ -n "$pid" ]]; then kill "$pid" 2>/dev/null || true; wait "$pid" 2>/dev/null || true; fi
  done
  rm -rf -- "$TMP"
}
trap cleanup EXIT
export RAG_LAB_DB="$TMP/lab.sqlite3"
LAB_SMOKE_TOKEN="$("$PYTHON" -c 'import secrets; print(secrets.token_urlsafe(32))')"
LAB_SMOKE_OTHER_TOKEN="$("$PYTHON" -c 'import secrets; print(secrets.token_urlsafe(32))')"
export LAB_SMOKE_TOKEN LAB_SMOKE_OTHER_TOKEN
RAG_LAB_TENANT_TOKENS="$("$PYTHON" -c 'import json,os; print(json.dumps({"smoke-a":os.environ["LAB_SMOKE_TOKEN"],"smoke-b":os.environ["LAB_SMOKE_OTHER_TOKEN"]}))')"
export RAG_LAB_TENANT_TOKENS
export RAG_LAB_API_URL="http://127.0.0.1:$API_PORT"
export LAB_SMOKE_BASE_URL="http://127.0.0.1:$WEB_PORT"
"$PYTHON" -m uvicorn app:app --app-dir research/rag-security/lab/api --host 127.0.0.1 --port "$API_PORT" >"$TMP/api.log" 2>&1 &
api_pid=$!
"$NODE" apps/rag-research-dashboard/node_modules/next/dist/bin/next start apps/rag-research-dashboard --hostname 127.0.0.1 --port "$WEB_PORT" >"$TMP/web.log" 2>&1 &
web_pid=$!
wait_http() {
  local url=$1 pid=$2
  for _ in {1..50}; do
    kill -0 "$pid" 2>/dev/null || return 1
    if curl --noproxy '*' --max-time 2 -fsS "$url"; then return 0; fi 2>/dev/null
    sleep .25
  done
  return 1
}
wait_http "$RAG_LAB_API_URL/api/v1/health" "$api_pid" >/dev/null
wait_http "$LAB_SMOKE_BASE_URL/" "$web_pid" >"$TMP/dashboard.html"
grep -q 'RAG Research Lab' "$TMP/dashboard.html"
echo 'PASS dashboard page served'
"$NODE" scripts/smoke-rag-research-lab.mjs
