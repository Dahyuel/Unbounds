# Research dashboard HTTP smoke check

This check uses a random synthetic English document to verify the same-origin dashboard proxy, Custom Python API, BM25 retrieval, saved experiment evidence, and (optionally) tenant separation. It does not call a model or assert a security result. It deletes the synthetic document afterward; the test's saved experiment is intentionally left in the disposable store for inspection.

## Run

Start the research API with a disposable SQLite path and test-only tenant token(s), then start the research dashboard in the same cloud environment. For example:

```bash
export RAG_LAB_DB="$PWD/.data/rag-lab-smoke.sqlite3"
export RAG_LAB_TENANT_TOKENS='{"smoke-a":"replace-with-test-token-a","smoke-b":"replace-with-test-token-b"}'
uvicorn app:app --app-dir research/rag-security/lab/api --host 127.0.0.1 --port 8010
```

In a second shell in that same environment:

```bash
export RAG_LAB_API_URL=http://127.0.0.1:8010
pnpm --filter @unbounds/rag-research-dashboard dev
```

After both are ready, in another shell:

```bash
LAB_SMOKE_TOKEN='replace-with-test-token-a' \
LAB_SMOKE_OTHER_TOKEN='replace-with-test-token-b' \
node scripts/smoke-rag-research-lab.mjs
```

The test expects the dashboard at `http://127.0.0.1:3004` and proxy route `/api/research`; override with `LAB_SMOKE_BASE_URL` or `LAB_SMOKE_API_PREFIX` if needed. `LAB_SMOKE_OTHER_TOKEN` is optional and enables an isolation check. Use only throwaway credentials and a disposable data path. Do not use production credentials or data.

## Interpreting results

`PASS` lines show the individual HTTP checks. `CLEANUP` confirms the temporary document was deleted. A `SKIP` for cross-tenant isolation means only one tenant was configured. The experiment response is expected to have `answer: null` and `security_verdict: "not_tested"`; this is retrieval plumbing, not an answer-generation or safety evaluation.

## Limits

The script tests the API through the dashboard's HTTP proxy; it does not automate the dashboard UI. The recorded experiment remains in the disposable SQLite database. Delete that database after collecting the smoke result. A passing test does not establish production authentication, PostgreSQL/RLS behavior, browser E2E, framework parity, or security effectiveness.
