# RAG lab cloud-first progress

Baseline: `feature/rag-research-lab` at `9b9d343d1b315e4a80bc7fba47d5ed11fa4125c9`. Work lands on `feature/rag-lab-cloud-first`; do not rewrite the source branch or merge PR #2. No later local changes were present on the source branch when checked; private desktop work was not inspected. Preserve the reference app, the 126-case dataset, and the distinct E5 summary and raw export. See the [migration handover](../handover/laptop-to-desktop-migration.md).

| Milestone | State | Environment and evidence |
|---|---|---|
| 1. Model-free vertical slice | Verified | Dot Cloud, Python 3.12 / Node 26. SQLite-backed Custom Python API, bearer-to-tenant binding, inline synthetic document upsert, BM25/document references/traces, saved runs with digest, and branded dashboard. |
| 2. Full custom functionality | Not started | Next: bounded, local-only file ingestion; metadata/version/chunking; document permissions and supporting tests, then model interfaces. |
| 3. Native framework implementations | Not started | Existing Haystack scaffold retained; verify and pin native APIs on Python 3.12 before enabling services. |
| 4. Shared infrastructure | Not started | SQLite is development-only. Use a verified Docker-capable runner for PostgreSQL and Compose. |
| 5. Research security settings | Not started | Existing tenant separation is a development control, not production platform integration or a measured security outcome. |
| 6. Complete dashboard and browser tests | In progress | First slice is functional over HTTP. Browser interaction, comparison, file upload and additional controls remain. |
| 7. Notebook and model experiments | Not started | Earlier Colab CPU smoke verified runtime access, not GPU allocation or model performance. Kaggle accelerator access unverified. Do not repeat E5 for infrastructure checking. |

## Milestone 1 evidence

- API unit/contract tests: **7 passed**, including zero-score rejection, stable ordering, server-derived tenant, same document IDs in different tenants, unauthenticated rejection, and saved-digest verification after app recreation.
- Independent baseline: **5 existing reference-app tests passed**, with no source or dataset changes.
- Dashboard: TypeScript checks and Next.js production build passed. The real dashboard returned HTTP 200.
- `bash scripts/check-rag-research-lab.sh`: **9 assertions passed** (dashboard page, health, 401, framework capability, ingestion, BM25, saved result, history, second tenant isolation) and document cleanup passed.
- SQLite store and services were disposable. No model weights, real records, paid inference, public datasets, or local PC capacity were used.
- Browser-mode tests, PostgreSQL/RLS, Docker and full framework parity are not established by these checks. No new scientific performance metrics were produced.

Use the [lab startup guide](../../research/rag-security/lab/README.md) and [HTTP test guide](rag-cloud-smoke.md) to recreate the verified slice.
