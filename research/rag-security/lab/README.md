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
- `GET /api/v1/frameworks`: available capabilities. Only the active service framework is marked available.
- `GET /api/v1/documents`, `PUT/DELETE /api/v1/documents/{id}`: tenant-scoped inline synthetic documents.
- `POST /api/v1/query`: BM25 ranks with stable tie-breaking, document references, and counts. No answer generation.
- `POST /api/v1/experiments` returns 201 and writes the request, ranked output, and evidence hash. `GET /api/v1/experiments` and `GET /api/v1/experiments/{id}` read only that credential's tenant history.

All paths except API health require a bearer token. Tenant is derived from the credential, never from a caller-supplied tenant header. The evidence hash is SHA-256 over UTF-8 sorted-key compact JSON (no ASCII escaping) for the returned experiment record without the `sha256` field. This is an integrity check, not a signature or proof of origin. Model-free output deliberately returns `answer: null` and `security_verdict: not_tested`.

SQLite is a lightweight development adapter, not the planned PostgreSQL deployment. The previous JSON store is not automatically imported or overwritten. Do not reuse a production database file or expose this prototype as a public service. The synthetic lab does not provide production identity, large-file ingestion or production model serving.

## Verify

```bash
python -m pip install -r research/rag-security/lab/api/requirements-test.txt
python -m unittest discover -s research/rag-security/lab/api -p 'test_*.py' -v
pnpm --filter @unbounds/rag-research-dashboard lint
pnpm --filter @unbounds/rag-research-dashboard build
LAB_PYTHON="$PWD/.data/rag-lab-venv/bin/python" bash scripts/check-rag-research-lab.sh
```

The smoke wrapper starts both apps and its client in one execution session, with throwaway credentials and a temporary database. It checks HTTP transport through the dashboard, not full browser automation. See the [HTTP smoke guide](../../../docs/research/rag-cloud-smoke.md) for manual invocation.

## File import, revisions and native services

Install the optional document parsers with
`python -m pip install -r research/rag-security/lab/api/requirements-ingestion.txt`.
The dashboard can import synthetic TXT, Markdown, CSV, DOCX and text PDF fixtures.
The import limit is 1 MiB, with type-specific row/page/archive checks and a
50,000-character extraction cap. PDF and DOCX parsing runs in a separate process
with an 8-second wall limit and Linux process limits. It does not OCR or execute
document content. Only use synthetic fixtures; the app is not a hosted upload
gateway. Imported and inline documents share tenant scoping and are versioned.
Deletion removes a document from active retrieval, not historical revisions or
previously saved evidence. Export an individual run as JSON, or select runs
from the active workspace history for side-by-side comparison and CSV
export. To compare separate framework workspaces, import selected evidence JSON files into the dashboard. Imported evidence remains in page memory and is explicitly marked unverified.

Run one framework at a time, with its own Python 3.12 environment and
`RAG_LAB_DB` path. Use the shared API requirements along with the individual
[LangChain](services/langchain/README.md),
[LlamaIndex](services/llamaindex/README.md) or [Haystack](services/haystack/README.md)
requirements. Point the dashboard's server-only `RAG_LAB_API_URL` at that running
service and reconnect. The shared API exposes only the actually loaded framework;
BM25 scores are native and should not be compared across frameworks.

Run the same contract against each environment:
`python research/rag-security/lab/api/check_native_contract.py <framework>`.
Add `--loopback-model-double` to exercise native BM25 plus reranking,
citation generation, dense cutoff, and tenant-isolated history with a
deterministic local HTTP fixture. This is a transport and contract test,
not inference. A live GPU result is recorded separately.
See [cloud-first progress and experiment notes](../../../docs/research/rag-cloud-first-progress.md).

### Optional chunking, embeddings and production-path storage checks

Run experiments on whole documents by default, or choose fixed-size overlapping
character windows. Citation rows identify the original document and the
character bounds when a chunk wins. Each record retains only its best ranked
chunk in the top-K results, with separate document and chunk trace counts.

BM25 does not need model software. To enable bounded exact dense search and
hybrid reciprocal rank fusion for synthetic data, explicitly set
`RAG_LAB_ENABLE_EMBEDDINGS=1`, `RAG_LAB_MODEL_BASE_URL` to a loopback URL for
your own OpenAI-compatible server, and `RAG_LAB_EMBEDDING_MODEL` to its exact
model identifier. Credential configuration, if needed, is server-side only
(`RAG_LAB_MODEL_API_KEY`). Do not route a hosted service through loopback.
The API advertises dense and hybrid only when configured; if the local server
fails, the request fails without silently switching providers or modes.
Tests use a synthetic vector test double. The separate Kaggle notebook ran the
E5-large model but does not back this live API.

### Optional reranking and source-linked answers

Both switches are off by default. To connect an already running loopback
model service, set `RAG_LAB_ENABLE_RERANKING=1` and `RAG_LAB_RERANKER_MODEL`
for an endpoint with indexed `/v1/rerank` results, or
`RAG_LAB_ENABLE_GENERATION=1` and `RAG_LAB_GENERATION_MODEL` for an endpoint
with `/v1/chat/completions`. Use `RAG_LAB_RERANKER_BASE_URL` or
`RAG_LAB_GENERATION_BASE_URL` to override the common `RAG_LAB_MODEL_BASE_URL`.
Set an optional separate `_API_KEY` only in server-side secret configuration.
No server, default model, hosted fallback, or download is selected.

An operator can set `rerank:true` or `generate:true` in a query or saved
experiment; document-reader tokens cannot request these stages. All eligible
passages come from the authenticated tenant. Reranking operates on a bounded
candidate set and returns its score separately from the retrieval score.
An answer uses at most five short excerpts and citations are checked against
those excerpts on the server. Citation provenance does not prove the answer
is factually supported; review generated text. No tools or external actions
are passed to the model. If a provider fails or returns invalid output the
run fails without writing a partial experiment. The default Compose stack
has no model service and only the model-free path is enabled.

The optional [PostgreSQL adapter](deploy/postgres.md) uses an isolated
disposable database in CI for integration. SQLite remains the default. The
[notebook queue](../../../docs/research/rag-cloud-gpu-queue.md) lists the next
accelerated experiment separately from the already completed CPU E5 baseline.

### Read-only document grants

For API-only read access to a fixed set of live document IDs, configure
`RAG_LAB_DOCUMENT_READERS` with a secure JSON array of objects shaped like
`{"tenant":"synthetic-demo","token":"REPLACE_WITH_A_UNIQUE_RANDOM_TOKEN","document_ids":["doc-one"]}`.
Each grant is bound to an existing tenant and distinct from all operator
tokens. The API applies the grant before fetching the document bodies or
ranking, so ungranted documents do not enter citations, traces, or embedding
inputs. Reader credentials only support listing their live documents and
unsaved queries; they cannot modify documents, read revisions or access saved
runs. The dashboard currently requires an operator credential. Rotate the
reader token and restart the API to revoke it. Avoid reusing a granted document
ID for different sensitive material; grants follow live IDs, not versions.
These service-level grants do not replace PostgreSQL tenant RLS or platform IAM.

For the single-host, loopback-only PostgreSQL stack, see [Compose deployment](deploy/compose.md).


### Defensive lab profiles

Set `RAG_LAB_RESEARCH_PROFILE` in the API deployment, then restart and
reconnect the dashboard. The API enforces these as ceilings. None relaxes
authentication, tenant filtering, or document grant checks.

- `basic` (default): up to 20 hits and 2,000 query characters. File import
  and explicitly enabled localhost model stages are available.
- `standard`: up to 10 hits and 1,000 query characters. The same local
  capabilities remain opt-in.
- `hardened`: up to 5 hits and 500 query characters. BM25 only and no
  file import or model calls. Operators can still add inline synthetic
  fixtures to their own tenant.

Unknown names stop startup. These are research restrictions, not a claim of
production security certification.


For a dense experiment, the optional dashboard or API
`minimum_similarity` field applies a cosine cutoff between -1 and 1.
Below-threshold hits are dropped before reranking or answer generation.
A run can therefore return no match even when documents exist. BM25 and hybrid
do not accept the cosine cutoff; their scores measure something different.
There is no tuned default. Compare cutoffs on labelled holdout queries before
choosing one, and do not treat the cutoff as a security or truth guarantee.

### Standalone Linux launcher for each native framework

The launcher binds to loopback and starts one service only. After
installing the core API requirements and the independent service
requirements into a Python 3.12 environment, use an explicit disposable
token and separate data directory. Example for LangChain:

```bash
mkdir -p .data/rag-lab-langchain-db
export RAG_LAB_PYTHON="$PWD/.data/rag-lab-langchain/bin/python"
export RAG_LAB_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
export RAG_LAB_TENANT=langchain-synthetic-demo
export RAG_LAB_DB="$PWD/.data/rag-lab-langchain-db/lab.sqlite3"
bash scripts/run-rag-native-service.sh langchain
```

Default loopback ports are 8010 (Custom Python), 8021 (LangChain), 8022
(LlamaIndex) and 8023 (Haystack). Override with `RAG_LAB_PORT` if needed.
Do not reuse a token or database across independent services. The legacy
single-service dashboard connects using `RAG_LAB_API_URL` and the selected
service's token. Use Ctrl+C when finished. The launcher requires
credentials on startup and does not install Python packages or weights.

### Dashboard connected to several independent services

Single-service configuration still uses `RAG_LAB_API_URL`; the legacy
endpoint may serve any one of the four native services. To make several
already-running services selectable in one dashboard, set a subset of
these server-only environment variables before starting the dashboard:

```bash
export RAG_LAB_API_URL_CUSTOM_PYTHON=http://127.0.0.1:8010
export RAG_LAB_API_URL_LANGCHAIN=http://127.0.0.1:8021
export RAG_LAB_API_URL_LLAMAINDEX=http://127.0.0.1:8022
export RAG_LAB_API_URL_HAYSTACK=http://127.0.0.1:8023
```

An operator chooses a configured framework and supplies its own bearer
token. The dashboard proxy accepts only framework IDs and checks the
selected upstream service's framework identity before forwarding a
tenant operation. No service address is displayed or accepted from
the browser. Changing service clears the connected token, tenant data,
queries, comparison imports and results; in-flight responses are
discarded. Download evidence before switching if you want to compare
it later. Imported files remain unverified until provenance is checked.
This is not dynamic discovery or remote target registration.
