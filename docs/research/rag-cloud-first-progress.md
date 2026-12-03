# RAG lab cloud-first progress

Baseline: `feature/rag-research-lab` at `9b9d343d1b315e4a80bc7fba47d5ed11fa4125c9`. Milestone 1 was pushed as `bb273fb` on `feature/rag-lab-cloud-first`; do not rewrite the source branch or merge PR #2. No later local changes were present on the source branch when checked; private desktop work was not inspected. Preserve the reference app, the 126-case dataset, and the distinct E5 summary and raw export. See the [migration handover](../handover/laptop-to-desktop-migration.md).

| Milestone | State | Environment and evidence |
|---|---|---|
| 1. Model-free vertical slice | Verified | Dot Cloud, Python 3.12 / Node 26. SQLite-backed Custom Python API, bearer-to-tenant binding, inline synthetic document upsert, BM25/document references/traces, saved runs with digest, and branded dashboard. |
| 2. Full custom functionality | In progress | Bounded local-only file import, tenant-scoped revisions, and JSON export verified in Dot Cloud. Chunking, metadata/permissions and model interfaces remain. |
| 3. Native framework implementations | Model-free portion verified | Four distinct BM25 implementations pass the shared API contract. Controlled embedding/generation comparison remains. |
| 4. Shared infrastructure | In progress | SQLite is development-only. A branch-scoped CI workflow is configured to run disposable Docker/PostgreSQL readiness; app PostgreSQL and Compose integration remain. |
| 5. Research security settings | Not started | Existing tenant separation is a development control, not production platform integration or a measured security outcome. |
| 6. Complete dashboard and browser tests | In progress | First slice is functional over HTTP. File upload, version lookup and JSON export are connected. Full browser run, comparison and model controls remain. |
| 7. Notebook and model experiments | Not started | Earlier Colab CPU smoke verified runtime access, not GPU allocation or model performance. Kaggle accelerator access unverified. Do not repeat E5 for infrastructure checking. |

## Milestone 1 evidence

- API unit/contract tests: **7 passed**, including zero-score rejection, stable ordering, server-derived tenant, same document IDs in different tenants, unauthenticated rejection, and saved-digest verification after app recreation.
- Independent baseline: **5 existing reference-app tests passed**, with no source or dataset changes.
- Dashboard: TypeScript checks and Next.js production build passed. The real dashboard returned HTTP 200.
- `bash scripts/check-rag-research-lab.sh`: **9 assertions passed** (dashboard page, health, 401, framework capability, ingestion, BM25, saved result, history, second tenant isolation) and document cleanup passed.
- SQLite store and services were disposable. No model weights, real records, paid inference, public datasets, or local PC capacity were used.
- Browser-mode tests, PostgreSQL/RLS, Docker and full framework parity are not established by these checks. No new scientific performance metrics were produced.

Use the [lab startup guide](../../research/rag-security/lab/README.md) and [HTTP test guide](rag-cloud-smoke.md) to recreate the verified slice.

## Second checkpoint: document lifecycle and native retrieval

- Dot Cloud verified **17 API and parser tests**, **13 native-adapter tests** (5 LangChain, 6 LlamaIndex, 2 Haystack), and a shared contract executed against all four actual service implementations. The dashboard build, type check, and nine HTTP transport assertions passed again.
- Haystack initially failed to initialize because its optional telemetry tried to write to the read-only home directory. Disabling that telemetry before native import resolved it; native and shared-contract tests then passed.
- GitHub Actions is scoped to this branch and configured for verified public-repository standard Linux runner pricing. Workflow execution and its browser/database assertions are not verified by the Dot Cloud tests. PostgreSQL is a runner readiness probe, not the application storage backend.
- File import remains restricted to synthetic research records. It adds text extraction, per-tenant revisions and bounded PDF/DOCX worker processes, not OCR, arbitrary file processing or production document permissions.

### Preliminary CPU screen: CF-TRUSTED-BM25-001

The runner reads only the existing normal queries and trusted reference documents, and groups the corpus by tenant and language. It never runs the synthetic attack queries, uses no untrusted test documents, and calls no models. Each engine returned the relevant reference first for all **42 English, 42 Arabic and 42 mixed-language** cases: Recall@1/5/10, MRR@10 and nDCG@10 were 1.0 for every engine and language group. Existing unique lexical policy identifiers make this an easy fixture. It cannot distinguish model quality or security and does not replace the earlier E5 and BM25 screens. Raw ranks and reproduction metadata: [cloud-first results](../../research/rag-security/experiments/results/raw/cloud-first/). Commands: run `screen_native_retrieval.py <framework> --output <file>` from each pinned Python 3.12 environment.

## Third checkpoint: optional retrieval and storage

- Added configurable overlapping character windows with document citation offsets.
  Optional dense retrieval and hybrid fusion use a loopback-only embedding adapter;
  BM25 remains the model-free default. Unit tests exercise synthetic vectors and
  disabled-provider behavior; no real model inference was performed.
- Added an opt-in PostgreSQL adapter and disposable CI check for a restricted
  runtime role, row-level security, revisions and persisted experiments. Only
  [CI run 47151044048](https://github.com/Dahyuel/Unbounds/actions/runs/47151044048)
  passed the restricted-role PostgreSQL adapter and connected Chromium checks.
- Initial browser run reached a real saved retrieval with a citation. An exact-hit
  assertion failed because the original query also contained the word "order",
  matching a second fixture. The test now searches terms unique to the expected
  fixture and still requires the exact one-document trace.
- Added the portable pinned [E5-large notebook and experiment queue](rag-cloud-gpu-queue.md).
  Its structure and syntax are verified; no accelerator allocation or model
  weight download has been confirmed.
- Still pending: real inference, reranker integration, compare/export completeness
  (including CSV from the dashboard), document-level permissions, full research
  profiles, Compose/offline validation, and additional GPU notebooks/experiments.

## Fourth checkpoint: read-only document access and deployment
- Synthetic document-reader grants filter by tenant and live document ID in
  the storage adapter before ranking. These API-only credentials cannot edit,
  read old versions or access operator evidence. Dot Cloud verified **30 API
  and parser tests**; CI adds a disposable PostgreSQL check for the same rule.
- The lab has a standalone Compose definition for dashboard, Custom Python
  and restricted-role PostgreSQL. Only the dashboard publishes a loopback
  port. The branch CI is configured to run the Chromium journey against
  Compose and then verify persistence after recreating the containers.
  This document is not evidence that the new run has passed.
- Dashboard operators can compare runs from their current workspace and export
  formula-safe CSV. This is not yet a joined view across separate native
  framework service stores. The browser journey covers selecting and exporting
  two real runs, including a benign spreadsheet formula marker.
