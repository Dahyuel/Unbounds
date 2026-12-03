# Unbounds RAG research lab

This model-free lab is separate from the production assessment engine and Safe Harbor. It is for controlled synthetic experiments, not production or public deployment. The original scientific baseline remains in [reference_app](../reference_app/).

## Start the vertical slice

From the repository root, use Python 3.12 and Node 26 with pnpm 11.25.0:

```bash
python3.12 -m venv .data/rag-lab-venv
source .data/rag-lab-venv/bin/activate
python -m pip install -r research/rag-security/lab/api/requirements.txt
pnpm --filter '@unbounds/rag-research-dashboard...' install --frozen-lockfile
export RAG_LAB_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
export RAG_LAB_TENANT=synthetic-demo
export RAG_LAB_DB="$PWD/.data/rag-lab.sqlite3"
python -m uvicorn app:app --app-dir research/rag-security/lab/api --host 127.0.0.1 --port 8010
```

In a second terminal **in the same network namespace**, start the dashboard:

```bash
RAG_LAB_API_URL=http://127.0.0.1:8010 pnpm --filter @unbounds/rag-research-dashboard exec next dev --hostname 127.0.0.1 --port 3004
```

Open `http://127.0.0.1:3004`, enter the generated token from the API session, add the synthetic examples, then run and save an experiment. The displayed ranking, document references and trace reflect the retrieval actually run. The token is not stored by the dashboard. Stop both processes when finished. The workspace DB is ignored in Git. Keep it private; deleting a document does not rewrite evidence from prior runs. The optional `RAG_LAB_TENANT_TOKENS` JSON environment variable maps tenant names to distinct tokens and supersedes the one-tenant variables. Configure it securely, never in tracked files.

## Contract v1.0

- `GET /api/v1/health`: service and contract status.
- `GET /api/v1/frameworks`: available capabilities. Only Custom Python is available through this API at this milestone.
- `GET /api/v1/documents`, `PUT/DELETE /api/v1/documents/{id}`: tenant-scoped inline synthetic documents.
- `POST /api/v1/query`: BM25 ranks with stable tie-breaking, document references, and counts. No answer generation.
- `POST /api/v1/experiments` returns 201 and writes the request, ranked output, and evidence hash. `GET /api/v1/experiments` and `GET /api/v1/experiments/{id}` read only that credential's tenant history.

All paths except API health require a bearer token. Tenant is derived from the credential, never from a caller-supplied tenant header. The evidence hash is SHA-256 over UTF-8 sorted-key compact JSON (no ASCII escaping) for the returned experiment record without the `sha256` field. This is an integrity check, not a signature or proof of origin. Model-free output deliberately returns `answer: null` and `security_verdict: not_tested`.

SQLite is a lightweight development adapter, not the planned PostgreSQL deployment. The previous JSON store is not automatically imported or overwritten. Do not reuse a production database file or expose this prototype as a public service. Document-level permission roles, large-file ingestion, framework-native retrieval, profiles and model inference are separate milestones.

## Verify

```bash
python -m pip install -r research/rag-security/lab/api/requirements-test.txt
python -m unittest discover -s research/rag-security/lab/api -p 'test_*.py' -v
pnpm --filter @unbounds/rag-research-dashboard lint
pnpm --filter @unbounds/rag-research-dashboard build
LAB_PYTHON="$PWD/.data/rag-lab-venv/bin/python" bash scripts/check-rag-research-lab.sh
```

The smoke wrapper starts both apps and its client in one execution session, with throwaway credentials and a temporary database. It checks HTTP transport through the dashboard, not full browser automation. See the [HTTP smoke guide](../../../docs/research/rag-cloud-smoke.md) for manual invocation.
