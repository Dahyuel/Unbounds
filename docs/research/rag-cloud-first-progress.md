# RAG lab cloud-first progress

Baseline: `feature/rag-research-lab` at `9b9d343d1b315e4a80bc7fba47d5ed11fa4125c9`. Milestone 1 was pushed as `bb273fb` on `feature/rag-lab-cloud-first`; do not rewrite the source branch or merge PR #2. No later local changes were present on the source branch when checked; private desktop work was not inspected. Preserve the reference app, the 126-case dataset, and the distinct E5 summary and raw export. See the [migration handover](../handover/laptop-to-desktop-migration.md).

| Milestone | State | Environment and evidence |
|---|---|---|
| 1. Model-free vertical slice | Verified | Dot Cloud, Python 3.12 / Node 26. SQLite-backed Custom Python API, bearer-to-tenant binding, inline synthetic document upsert, BM25/document references/traces, saved runs with digest, and branded dashboard. |
| 2. Full custom functionality | In progress | File import, scoped permissions, chunking and model transport are implemented; full real-model serving, reranking and grounded generation remain. |
| 3. Native framework implementations | Model-free portion verified | Four distinct BM25 implementations pass the shared API contract. Controlled embedding/generation comparison remains. |
| 4. Shared infrastructure | In progress | SQLite is the disposable default. Restricted PostgreSQL, Custom Python Compose and restart persistence passed cloud CI; offline bundle remains. |
| 5. Research security settings | In progress | Tenant RLS and API reader grants passed. Full defensive research profiles and production integration still remain. |
| 6. Complete dashboard and browser tests | In progress | Chromium verified the saved run, comparison, and CSV journey on Compose. Cross-workspace comparison and real model controls remain. |
| 7. Notebook and model experiments | In progress | First E5-large experiment completed on Kaggle T4. Other model candidates, harder comparison fixtures and reproducibility runs remain. |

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

## Verified Compose and first Kaggle GPU run

- [Cloud CI 47155218044](https://github.com/Dahyuel/Unbounds/actions/runs/47155218044)
  passed the full Chromium dashboard journey, two-run comparison and CSV
  download, PostgreSQL restricted-role and scoped-document assertions, loopback
  dashboard binding, unpublished API/database ports, and saved-run persistence
  after Compose recreation. The initial port test stopped before the browser;
  the corrected test inspects Docker's real host bindings.
- `D3-E5L-001` ran on an included-quota Kaggle Tesla T4
  (Python 3.13.16, PyTorch 2.11.0+cu130, CUDA). It ranked the relevant trusted
  reference first for all 126 normal-query cases (42 each in English,
  Arabic, and mixed Arabic/English). Recall@1/5/10, MRR@10 and nDCG@10
  were 1.0. Ranking took 34.18 seconds including per-query corpus encoding
  and not including install, weight download or load. These templated
  fixtures do not distinguish the E5-large result from the model-free BM25
  screen on top-line accuracy. This is neither a security result nor a
  reason to choose E5-large for production. No generation was performed.
- Downloaded the exact [JSON](../../research/rag-security/experiments/results/raw/cloud-first/D3-E5L-001.json)
  and [CSV](../../research/rag-security/experiments/results/raw/cloud-first/D3-E5L-001-ranks.csv)
  only, checked all 126 IDs and ranks against the pinned synthetic fixture,
  and stopped the GPU session. JSON SHA-256:
  `afc5c61cc99639965534542e3d682a334ad3cc72c79795e29d79e5ff565463ef`.
  CSV SHA-256:
  `c86d3406acacfb8243f031063e0d7537c1519c7008fc2df58a8f39275b6e0f3a`.

## Optional model steps and cross-workspace comparison

- The API and dashboard can now request opt-in local reranking and source-linked
  generated answers in any framework service. Default BM25 records retain the
  original shape. Scoped reader grants never enable model answer/rerank stages.
  Answer citation IDs are checked against the exact evidence sent, not against
  factual entailment. Dot Cloud passed 35 API/parser tests, all four shared contracts and live HTTP through the dashboard proxy into deterministic loopback service doubles. Kaggle E5-large
  results do not imply a live API model server or real reranker/generator runs.
- Operators can import selected evidence JSON from separate framework workspaces
  to compare with connected workspace history without uploading or persisting it.
  Imported data is labelled unverified; raw retrieval scores are not comparable
  across systems. Browser verification for this new import flow is in CI.

## Harder multilingual retrieval and defensive profiles

- [CI 47159572095](https://github.com/Dahyuel/Unbounds/actions/runs/47159572095)
  passed both Chromium tests, including local cross-framework evidence import.
  The previous failure was an assertion that still expected the old
  disconnect message; no tenant boundary was loosened.
- Basic, Standard and Hardened are server-enforced research profiles.
  Hardened disallows file import and model calls, and caps both query size and
  results. All profiles retain authentication, grants and storage isolation.
  Dot Cloud ran 41 API/parser tests and built the dashboard.
- In `CF-TRUSTED-PARAPHRASE-001`, all four native BM25 engines ranked the
  correct policy first for 16/36 answerable paraphrases and retrieved it
  among the first five for 32/36. They differed slightly on rank order
  (MRR@10 0.631 to 0.648). Each returned no documents for just one of three
  unrelated controls. This small synthetic test does not establish a winner,
  quality on real corpora, or a security rating.
- [Fixture and protocol](../../research/rag-security/datasets/relevance/) and
  [four raw rankings](../../research/rag-security/experiments/results/raw/cloud-first/relevance/)
  are preserved. The [new GPU notebook](../../research/rag-security/notebooks/11_cloud_e5_large_lab_api.ipynb)
  is designed to test real E5-large through the API on the same fixture;
  no new model-backed result is claimed until that notebook runs.
- Colab refused the standard T4 allocation with “No backend with GPU
  available.” No CPU replacement or paid fallback was started. Use the
  already verified included-quota Kaggle GPU for the next approved run.

## First live model-backed HTTP mode comparison

- `CF-TRUSTED-E5L-PARAPHRASE-API-001` exercised the real Custom Python API
  and real E5-large embeddings on Kaggle T4 through its loopback model
  transport. It used immutable lab commit `5aa02d9` and the same 39-case
  fixture as the native BM25 screen. Both model modes answered retrieval
  requests, and the test verified saved evidence round-trip and that a second
  synthetic tenant could not see that evidence. The browser's real model
  provider, reranker and generator were not part of this experiment.
- Among 36 answerable cases, Dense ranked the relevant document first in
  30 (83.3%), Hybrid in 22 (61.1%), and each of the four BM25 baselines in
  16 (44.4%). Dense and Hybrid reached 36/36 in their top five. Neither
  model mode abstained on any of the three unrelated controls: the uncalibrated
  dense path returns a ranking even when the query has no relevant policy.
  This study is too small for a production model or security claim.
- Saved the [raw result](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-E5L-PARAPHRASE-API-001.json),
  SHA-256 `fb4b7b0e2cba278d9ba6adab80e705867cda198dcd79f81a6447b3b19d3f5f69`.
  Verified the fixture hash and all 39 case IDs for both modes and
  independently recomputed the metrics. Stopped the Kaggle GPU. No
  weights left Kaggle.
- [CI 47160442059](https://github.com/Dahyuel/Unbounds/actions/runs/47160442059)
  passed 41 API/parser tests, PostgreSQL checks and both Chromium journeys.
  The new model-free offline exporter and no-pull replay have been added;
  inspect their CI result separately before saying offline startup passed.


## Offline replay and approved BGE reranker

- [CI 47163112876](https://github.com/Dahyuel/Unbounds/actions/runs/47163112876)
  verified checksums, loaded all three exported images, started the
  standalone Compose manifest with no builds or pulls, and passed both
  browser journeys against the restored model-free lab. Windows and
  model-backed offline runtime were not tested.
- The [BGE reranker](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-OPEN-CANDIDATE-001-rerank.json)
  ran against exactly the native BM25 candidate set through the real
  HTTP API on a Kaggle Tesla T4. All 39 requests succeeded; top-1
  improved from 16 to 30 of 36 answerable cases, but top-five recall
  remained 32/36. BGE cannot recover documents that BM25 never retrieved.
  It abstained on just one of three unrelated controls, like BM25.
  Only a 13,958-byte JSON artifact was exported (SHA-256
  `ad49483b2fb165e6d8da6597ddb5f6a978c5a57e2839dfbb7067f28b40683fc9`);
  the GPU session was stopped.

- Qwen2.5-1.5B completed 11/12 live API calls. I reviewed the nine
  answerable cases: four fully supported and responsive, two partial,
  one not responsive, one retrieval-side empty result, and one 503 of
  undetermined cause. All three unrelated controls returned no answer.
  The [candidate review](rag-lab-candidate-review.md) records each category,
  raw data and the opt-in-only recommendation. The GPU session was stopped.


- [CI 47166156902](https://github.com/Dahyuel/Unbounds/actions/runs/47166156902)
  passed the real Chromium dashboard controls for embeddings, reranking,
  citation display, and dense cutoff against deterministic HTTP doubles.
  It also reverified the model-free online and offline no-pull stacks.
- Dot Cloud ran the expanded HTTP-double contract for each of Custom Python,
  LangChain, LlamaIndex and Haystack, including native BM25 with optional
  stages, dense cutoff and hidden cross-tenant run history. Live model
  measurements shown above are from the Custom Python lab runtime.


- The [paired E5/Qwen run](rag-lab-candidate-review.md#paired-qwen-follow-up-with-live-e5-dense-context)
  gave Qwen relevant citations on 9/9 answerable cases, up from 7/9 with
  BM25, but the manual full pass count stayed 4/9. Each unrelated control
  returned HTTP 503, not a successful abstention. Generation remains
  opt-in and experimental. The Kaggle GPU was stopped.
