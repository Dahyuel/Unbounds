# Unbounds Days 1–2 finalization

**Goal open (2026-12-04).** Close approved shared-platform and four-framework
research-lab requirements; leave a verified interface and evidence handoff for
Days 3–4. This is not a production qualification or an expansion of the lab.
The user checkpoint is `a4d696af9e5dc1e5ec1d38d6be83571b2106a80d`, on
`feature/rag-lab-cloud-first`, with
[passing CI](https://github.com/Dahyuel/Unbounds/actions/runs/47176386461).
Continuation: `feature/day1-day2-finalization`. The original
`feature/rag-research-lab` remains at `9b9d343d1b315e4a80bc7fba47d5ed11fa4125c9`.
Every milestone must record its commit, artifacts/CI, approvals, and its next
action here. Approval-dependent items do not block unrelated work.

## Controls and sources

Read [contributor rules](../../AGENTS.md), [original roadmap](../roadmap/seven-day-rag-plan.md),
[Phase 1 ADR](../decisions/0001-phase1.md), [historical Day 1–2 report](day1-day2-handover.md),
[backlog](experiment-backlog.md), [migration handover](../handover/laptop-to-desktop-migration.md),
[lab guide](../../research/rag-security/lab/README.md), [cloud progress](rag-cloud-first-progress.md),
[candidate review](rag-lab-candidate-review.md), [GPU queue](rag-cloud-gpu-queue.md),
and [latest lab handoff](rag-lab-release-handoff.md). Treat old handovers as dated
snapshots: in particular, their statements that no Kaggle or generation run
existed are not current. Preserve historical files, original reference results,
and the comparison baseline. The goal is the complete approved product, not a
reduced MVP; the production Attack and Evaluation Engines, Safe Harbor, MCP,
and new RAG frameworks are outside this continuation.

Use Dot Cloud CPU, GitHub Actions (Docker/PostgreSQL/Chromium), and free or
included Colab/Kaggle only. Keep model weights out of Dot Cloud and Git.
No PC, public dataset downloads, purchases, fine-tuning, PR merges, or
production model selection. This continuation tests trusted synthetic queries
and defensive controls, not exploit reproduction or offensive workflows.
Keep the present model-free deployment default until separately reviewed.

**Status vocabulary:** V = verified complete for the stated boundary;
I = implemented but not fully verified; P = partially implemented;
N = not implemented; B = blocked; D = explicitly deferred.
A model double, build, historical status claim, or prepared notebook is never
sufficient proof of live behavior. Evidence in the baseline rows refers to
the handoff checkpoint; reruns and new findings go under milestones.

## Day 1: shared platform

| ID | Requirement | Status | Location / evidence | Environment, dependencies and next action |
|---|---|---|---|---|
| D1-01 | Repository boundaries and reproducible baseline | V | Both branch refs verified; baseline CI passed | GitHub; keep historical branches immutable |
| D1-02 | Password authentication, session lifecycle and origin policy | I | `apps/platform-api/src/auth.ts`, `main.ts`, `tests/integration/platform.mjs` | GitHub Actions + disposable DB; verify complete session lifecycle |
| D1-03 | Offline auth and recovery, no external email dependency | P | Local password identity, architecture/authentication; recovery unverified | Verify clean local setup and document operator recovery before claiming offline auth |
| D1-04 | TOTP MFA and recovery codes | N | No enrollment/verification in the platform auth configuration | Implement and test approved TOTP and recovery behavior |
| D1-05 | Organization management and membership lifecycle | P | Organization create/list and membership boundary in platform `main.ts` | Expand verified membership management and preserve continuity |
| D1-06 | Owner, Admin, Analyst, Viewer and permission enforcement | P | Current SQL accepts owner/member, not four approved roles | Additive migration; map legacy meaning explicitly; authorization regression |
| D1-07 | PostgreSQL schema organization and migrations | P | `apps/platform-api/src/database/`, `migrate.ts` | Inventory and verify fresh + upgrade paths; resolve schema/grant strategy without rewriting migrations |
| D1-08 | PostgreSQL runtime roles, RLS, tenant isolation | I | Platform policies; laboratory restricted role verified separately | Test under low-privilege platform identity, not the migration administrator |
| D1-09 | Project and target metadata registry | I | Platform controller and contracts; registration is metadata only | Verify create/read/update and allowed per-role access; no target probing |
| D1-10 | Independent modules and registration/health | P | `packages/shared-contracts`, module docs, platform module listing | Test live health vs registered metadata and report unsupported capability explicitly |
| D1-11 | Shared API contracts | I | Shared contracts and v1 platform routes; lab contract verified independently | Extend platform integration contracts without changing other team modules |
| D1-12 | Service-to-service authentication | P | Existing module-specific configuration does not prove shared identity coverage | Inventory consumers, scope credentials, test rotation and denied identities before release |
| D1-13 | Environment config, secrets and bootstrap | I | Platform `config.ts` and deployment guides | Verify fail-closed behavior, safe output, and separate runtime/migration secrets |
| D1-14 | Evidence storage interfaces, backup/restore | P | PostgreSQL metadata and lab evidence; object-storage backend selection open | Design or test bounded generic compatibility; no account or purchase |
| D1-15 | Observability and append-only audit | P | Platform `audit_events` and audit endpoint | Verify permissions, metadata-only payloads, and OTel export independently |
| D1-16 | Durable queue: Redis vs PostgreSQL and BullMQ–Python | P | Architecture/backlog decision unresolved | Compare generic jobs, crash recovery, idempotency, and measurements; record trade-off, no engine implementation |
| D1-17 | S3 and vector storage decisions | P | Evidence and retrieval abstractions exist; storage sizing/benchmark open | Compare free isolated implementations against same fixtures; publish findings before choosing |
| D1-18 | Local model infrastructure and AI Gateway foundations | P | Local lab model interfaces; shared production choices open | Separate lab evidence from platform Gateway qualification; no rollout |
| D1-19 | Reproducible platform environment | I | pnpm/Node and SQL migrations; lab Compose not proof of platform deployment | GitHub Actions clean platform boot + health and auth checks |

## Day 2: four-service lab and research

| ID | Requirement | Status | Location / evidence | Environment, dependencies and next action |
|---|---|---|---|---|
| D2-01 | Preserve reference app, baseline and historical artifacts | V | Reference test suite and recorded Day 1–2 outputs; handoff CI | Keep changes additive |
| D2-02 | Independent native BM25 APIs and capability discovery | V | `lab/services/`, shared checker; real four-API Kaggle smoke | Put four clean isolated environments into continuation CI |
| D2-03 | Document lifecycle and TXT/MD/CSV/PDF/DOCX | I | `lab/api/ingestion.py`, API/parser tests; browser coverage incomplete | Exercise real browser uploads and revision/delete lifecycle |
| D2-04 | Chunk offsets, configurable retrieval and structured traces | I | Shared chunk/retrieval logic and API tests | Verify feature parity and observed trace fields against each running service |
| D2-05 | Dense and hybrid retrieval | I | Real E5-large through Custom; common adapter path and deterministic contract | Run actual embeddings with every applicable framework |
| D2-06 | Reranking and browser control | I | Real BGE through Custom; browser used deterministic provider | Verify actual reranker across service and browser paths |
| D2-07 | Generation and citation validation | I | Real Qwen on all four APIs; Chromium through Custom only | Exercise remaining browser paths; quality and abstention are separate |
| D2-08 | Conversation history and streaming | N | Saved single-turn experiments are not conversation history or streaming | Locate approved interface requirements before implementing |
| D2-09 | Experiment persistence, evidence integrity and isolation | V | SQLite round trip and digest; isolated lab PostgreSQL; second tenant 404 in real generation smoke | Retest with each model stage and browser exports |
| D2-10 | Document permissions and three defensive profiles | I | `access.py`, `test_access.py`, `test_profiles.py`, scope filtering before ranking | Verify live inference cannot see ungranted documents; test profile feature gates |
| D2-11 | Dashboard controls, comparison and states | P | Next app supports model toggles, traces, history, JSON/CSV and imported-unverified comparison | Add verified service selection, model/profile and metric views where deployment supports them; no dummy metrics |
| D2-12 | Complete embedding shortlist | P | E5-small Colab and E5-large Kaggle records, different runs/conditions | Official revision/license gate; compare approved remaining candidates on matching cases |
| D2-13 | Complete reranker shortlist | P | BM25 vs BGE same-candidate result; two Qwen candidates not measured | Freeze candidate pools; track ordering vs recall; measure runtime and errors |
| D2-14 | Complete generator shortlist | P | Qwen2.5-1.5B baseline with paired and gold-passage controls | Verify exact IDs; no substitutions; compare approved feasible candidates on separate held-out cases |
| D2-15 | Dataset expansion and splits | P | 126-case screening, harder 39-query dataset, original plan for 420 scenario families / 1,260 language variants | Expand safe trusted fixtures with group-level splits and domain/language breakdown; keep originals |
| D2-16 | Human review and historical worksheet | B | Historical 21-case worksheet missing; generated review queue does not establish human review | Record actual human reviewers separately from provisional labels; do not reconstruct historic results |
| D2-17 | Research evaluation tooling | P | `evaluate_relevance.py`, existing raw receipts | Add paired metrics, config hashes, versions, resource/error reporting and uncertainty; no Day 4 implementation |
| D2-18 | Held-out answer/abstention and cutoff calibration | P | Small Qwen paired/gold experiments; no calibrated threshold | Freeze held-out groups; tune only on development/validation; separate HTTP errors from abstentions |
| D2-19 | Real browser connection across all four frameworks | P | Chromium verified with live Qwen via Custom only; native APIs separately verified | Run full browser journey across other three, including evidence reopening/export and cross-framework comparisons |
| D2-20 | Multiple independent clean installs, startup and shutdown | I | Separate Kaggle Python environments and loopback starts | Add CI matrix; document model-free/model-enabled logs and shutdown |
| D2-21 | Linux Compose, disposable PostgreSQL and no-pull replay | V | Handoff CI, checksum validation and restart persistence | Keep coverage on continuation branch |
| D2-22 | Backup/restore and offline-model evidence | P | Linux no-pull image replay only; taken separately from offline install and inference | Test backup into new DB and verification; document model cache procedure as untested until measured |
| D2-23 | Windows, authorized local hardware and physical air gap | B | No PC authorized or air-gap evidence | Prepare commands, resources and cleanup; no local execution without request |
| D2-24 | Day 3 interface and defensive capabilities handoff | P | Reference/lab APIs, revision/reset behavior and trace locations | Inventory safe capabilities; distinguish synthetic fixtures from production targets |
| D2-25 | Day 4 research evidence and expected-outcomes handoff | P | Evidence hashes, research metrics and preserved evaluator smoke | Map trace fields, failure classes, and human review limitations |
| D2-26 | Public data, fine-tuning, new frameworks, production rollout | D | Explicitly excluded; Day 3/4 engines not started | Separate approval only |

## Milestones and open decisions

- **Baseline audit:** verified continuation base and original branches, mapped
  requirements, and started focused independent review. This initial
  classification is not the completed audit.
- **First engineering checkpoint:** wire the continuation branch into the
  existing lab CI and add an isolated native-contract matrix. Test inherited
  model-free and deterministic loopback-provider behavior without changing
  framework retrieval. This is not real model inference.
- **Blockers / approvals:** human review requires actual people; local hardware
  and physical air gap require authorization/evidence; exact candidate
  availability and free cloud feasibility must be verified. Architecture
  selections and final production model decisions remain subject to review.

### Checkpoint 1: audit and verification wiring (2026-12-04)

- **D1-02/07/08/09/19.** Wired a separate runner that starts only
  disposable PostgreSQL and the platform API/dashboard. It checks clean
  and repeat migration, restricted runtime role flags, forced RLS on
  four migrated tables, and the existing local authentication/tenant
  HTTP flow. It does not start the production assessment engine.
  Source is `.github/workflows/day12-platform-foundations.yml`.
  Workflow and shell blocks parsed in Dot Cloud; the [real platform smoke passed](https://github.com/Dahyuel/Unbounds/actions/runs/47372473477) on `5bcb501`.
  Platform RBAC still only has owner/member, membership lifecycle is
  incomplete, and MFA/recovery and domain schemas are missing. The
  source is not evidence that TOTP, offline install or full platform RLS
  are finished. Review [authentication](../architecture/authentication.md)
  and the pinned Better Auth 1.7.27 dependency before an additive change.
- **D2-02/20/21.** Both workflow trigger and branch guard allow the
  continuation. Four native contract jobs are isolated in independent
  environments. Existing Dot Cloud contracts passed for Custom Python,
  LangChain, LlamaIndex and Haystack with a deterministic loopback
  model provider; these checks are not new GPU inference. The original
  Compose, no-pull and browser jobs remain.
- **D2-03/09/19.** Added Chromium coverage for actual file upload,
  revisions, search, reopening saved evidence and JSON download, and
  document deletion while history persists. Playwright discovers the
  three tests in two specs. The lifecycle spec and existing lab tests [passed in CI](https://github.com/Dahyuel/Unbounds/actions/runs/47372473315) on `5bcb501`. The four independent network contracts also passed with deterministic model providers.
- **D2-15/16/17.** Added a
  [36-case calibration supplement and review queue](../../research/rag-security/datasets/relevance/README.md).
  All labels are provisional. Group alignment and the Custom Python
  BM25 smoke passed on Dot CPU. The paired retrieval summarizer adds
  JSON/CSV outputs, explicit request-error and empty-control accounting,
  language slices and scenario-family uncertainty when the group labels
  are known. Ran 51 lab API tests and a JSON/CSV paired summary against
  historical Custom Python and Haystack raw artifacts; no historical
  files changed. No new independent human labels or held-out evaluation
  are claimed.
- **D2-12/13/14.** The [model execution gate](day12-model-execution-gate.md)
  records publisher metadata for 13 approved model candidates. No new
  weights downloaded here. Model size is not proof of VRAM fit. The
  first pending GPU comparisons are Qwen3-Embedding-0.6B on matching
  trusted cases and Qwen3-Reranker-0.6B on a fixed candidate pool.

**Next work:** close approved local TOTP and one-time recovery through the additive
migration and actual HTTP/browser evidence. In parallel prepare
the first pinned free GPU comparisons using the existing harder corpus
and 36-case calibration set only for debugging. Keep the independent
held-out answer evaluation and new model recommendations behind real
review and resource gates.

### Checkpoint 2: local authentication and reproducibility work

- D1-04: configured pinned Better Auth local TOTP and encrypted one-time
  recovery codes, additive grants migration, and platform sign-in and
  enrollment UI. This is not forgotten-password recovery. The added
  disposable HTTP test covers verified enrollment and sign-in with TOTP
  and backup codes, including invalid or already-used code rejection.
  Type-check and static checks do not count as live verification.
- D2-15: added calibration shape and provisional review status tests
  so translated scenario families cannot silently drift.
- D2-22: wired a synthetic PostgreSQL logical restore into the lab CI
  job. It restores to a fresh database in the same disposable cluster,
  compares saved experiment and revision records, and checks restored
  RLS with the restricted runtime login. [Real restore and full lab CI passed](https://github.com/Dahyuel/Unbounds/actions/runs/47373508613).
  It is not a production restore or physical-air-gap check.
- D2-12: added a pinned, GPU-gated Qwen3-Embedding-0.6B notebook for
  live BM25/dense/hybrid API tests with same-fixture E5 comparison.
  CPU checks validate the fixture and model-free request harness; real
  model inference is pending.
- D2-24/25: [Day 3–4 interfaces and evidence readiness](day12-day3-day4-readiness.md)
  documents existing capabilities, cleanup, review status, metrics and
  future integration limits without implementing either engine.

### MFA verification follow-up

- The [first MFA workflow](https://github.com/Dahyuel/Unbounds/actions/runs/47373508473)
  proved local TOTP and single-use recovery over real HTTP, with
  PostgreSQL migrations and the existing platform smoke passing. Initial
  Chromium exposed a pre-hydration native form submission. Auth forms now
  default to POST and the initial submit is disabled until hydration;
  Chromium retest is required before marking platform MFA browser complete.

### Continued verification: free GPU and threshold gates

- **D2-12.** The Qwen3-Embedding-0.6B Kaggle T4 request remained queued;
  canceled it using the active-events panel and confirmed zero active
  events. The alternate Colab T4 attempt did not show an allocation;
  Colab's session manager showed no active session and the attempt was
  closed. Neither executed preflight or inference. No new model scores,
  model downloads or paid resources.
- **D2-18.** The offline cutoff utility
  `research/rag-security/lab/api/calibrate_dense_cutoff.py` selects from
  development-only captured cosine scores, requires a frozen relevance
  retention floor, matches scoring metadata, rejects shared scenario
  families and reports validation separately. Four focused tests and all
  57 current lab API tests passed on Dot CPU. No measured, independently
  reviewed calibration receipt yet supports a release threshold.
- **D2-23.** [Local validation handoff](day12-local-validation-handoff.md)
  separates prebuilt no-pull replay, offline inference and physical
  air-gap qualification. It provides preflight, stop gates, startup and
  cleanup; no PC was used and local timing is not measured.

- **D2-20.** Added `scripts/run-rag-native-service.sh` for explicit
  framework, isolated Python environment, dedicated local storage and
  loopback-only binding. Started all four HTTP services independently
  in Dot Cloud with native dependencies and distinct disposable
  credentials and SQLite files. Each advertised only its own framework
  and returned HTTP 401 for capability access without a credential;
  processes and scratch databases were removed after testing. This is
  not new GPU inference or independent Windows verification.

### Verified local MFA and infrastructure experiment checkpoint

- **D1-04.** [Isolated browser and HTTP verification passed](https://github.com/Dahyuel/Unbounds/actions/runs/47375931068)
  on `59758ca`. A real Chromium signup enrolled the authenticator and
  kept recovery codes hidden until verification. Password-only sign-in
  did not grant protected access; a backup code worked only once.
  Separate API processes isolate HTTP and Chromium test rate-limit
  buckets; the authentic runtime limits were not disabled. This is
  verified local MFA, not password reset or physical-air-gap testing.
- **D1-16.** Added the disposable BullMQ Node/Python test for Redis and
  PostgreSQL. The first run failed before execution due to the runner's
  unavailable Python patch, the second exposed an optional Redis
  client dependency and PostgreSQL schema initialization requirement.
  Both fixes are now in the probe only, never in platform dependencies.
  No comparative throughput or backend selection is claimed until
  actual results exist.

- **D2-11/19.** Added explicitly configured switching without changing
  native services or the legacy single-service option. From the
  production-built dashboard's real proxy on Dot Cloud, verified
  capability identity, synthetic document insert, experiment save,
  separate credentials and invalid framework denial for all four
  native services. This was an actual HTTP check, not browser or GPU
  evidence. Added a separate Chromium test on four live model-free
  services; verification is pending GitHub Actions.

- **D1-16 evidence:** real cross-language queue baseline passed on both
  Redis and PostgreSQL, 100/100 each with clean identity/digest checks.
  See the [queue results](day12-foundation-candidates.md#first-queue-interoperability-result).
  The item stays partial until durability/recovery experiments and an
  approved backend decision.

### Native BM25 calibration comparison

- **D2-15/17/18.** Executed all 36 provisional trusted calibration
  queries independently in Custom Python, LangChain, LlamaIndex and
  Haystack on Dot Cloud CPU. Each run completed 36 cases. All achieved
  Recall@1 0.500 and Recall@5 0.889 (gold consists of two sources), with
  both required sources in the top five on 14/18 answerable queries.
  None returned an empty list for any of the 18 unrelated controls.
  This is a model-free observation on development data, not a
  threshold, answer-generation or security result. LlamaIndex nDCG@10
  was 0.896 versus 0.901 in the other three. The paired summary treats
  translations of one family as grouped, and the CSV includes the
  language slices. The [raw predictions and summaries](../../research/rag-security/experiments/results/raw/day12/trusted-calibration-001)
  preserve fixture SHA, framework versions and metrics. No new
  independent human review is implied. All 57 lab API tests still
  passed in this checkpoint.

### Platform readiness and recovery checks in flight

- **D1-06 (approval needed before changes to effective access).** Proposed
  Owner for membership/roles, Admin for project and target edits, Analyst
  for evidence read without export, and Viewer for project/target metadata.
  Proposed evidence export for Owner and Admin only. Existing live access
  is unchanged. Continue unrelated work while the permission split is reviewed.
- **D1-10/12.** Added a separate authenticated RAG module health endpoint
  using only the predefined loopback service availability contract and
  its existing service credential. Registry metadata remains compatible.
  This does not qualify a new service identity scheme or run the production
  engine. Four module-health helper tests and the API type-check passed;
  platform HTTP validation against a fixed local availability stub is in CI.
- **D1-16.** Added a separate synthetic graceful worker restart and
  fail-once retry scenario to the verified BullMQ probe. Its static
  checks passed. This is not equivalent to a backend crash, queue
  restoration from disk, or production capacity. Live results pending.
- **D2-19.** A legacy disconnect-message mismatch interrupted the first
  full Chromium run after framework-switching code landed. The exact
  existing status was restored without weakening the test. The Dot
  host's Chromium wrapper had no executable and its alternate download
  was denied; GitHub Actions remains the browser verification path.

- **D2-19 verified (model-free).** On `8ab211f` the
  [full lab CI](https://github.com/Dahyuel/Unbounds/actions/runs/47378099632)
  passed the legacy Compose and no-pull Chromium tests, the browser
  model controls with deterministic doubles, and the new browser test
  switching between four actual separately installed native services.
  Chromium verified service identity, clearing the previous token and
  history, denying a token from another lab, saving a model-free
  experiment in each workspace, and reopening the correct workspace.
  This extends browser framework parity, not real GPU-provider parity.

### Foundation CI and candidate checkpoint

- **D1-10/12.** [Platform CI passed](https://github.com/Dahyuel/Unbounds/actions/runs/47378993800)
  authenticated HTTP module health with a local availability stub. This
  validates the platform contract and fail-closed status behavior, not the
  unimplemented production engine or a distinct service identity backend.
- **D1-16.** [Both queue recovery jobs passed](https://github.com/Dahyuel/Unbounds/actions/runs/47378994209):
  12/12 each across a planned, graceful Python worker restart,
  including a successful single retry. See the
  [raw receipts](../../research/rag-security/experiments/results/raw/day12/queue-recovery-001.json).
  Abrupt loss, storage durability, cancellation, and selection are open.
- **D1-17.** Added a small pgvector exact/HNSW benchmark on an isolated
  GitHub runner, with synthetic vectors, identical pairs, plan checks,
  tenant filtering and post-restart deletion verification. Only syntax
  has been checked in Dot Cloud; the live database result is pending.
- **D2-19.** [Laboratory regression passed again](https://github.com/Dahyuel/Unbounds/actions/runs/47378994068),
  including Compose and all four native environments. Real model browser
  parity remains open.

### Approved role policy, human review, and vector results

- **D1-05/06:** Ahmed selected Owner-only membership and role management.
  Legacy members map to Viewer without automatic elevation. Owners and
  Admins can change project/target metadata and export evidence; Analysts
  read evidence but cannot use the export function; Viewers read project/target
  metadata, not assessment evidence. An authorized reader could still copy
  information visible to them. Owner-only historical POC execution
  permissions were not widened. The additive migration enforces scoped
  membership data and protects the last Owner. Dashboard Settings uses
  pre-existing account IDs, not an email lookup or invitation server.
  Local type checks passed; live CI proof is pending.
- **D1-17:** The [pgvector probe](https://github.com/Dahyuel/Unbounds/actions/runs/47380885835)
  passed on 1k/10k/50k synthetic vectors. At 50k, HNSW recovered 97.92%
  of the exact top ten on average and did not beat exact p95. This does
  not settle the vector backend or represent production embeddings.
- **D2-16:** Ahmed approved independent review with Karim. The
  [blank two-reviewer packet](../../research/rag-security/datasets/relevance/day12-independent-review/README.md)
  covers 12 safe development-calibration cases. No labels have been
  received; the missing historical worksheet stays missing.
- **D2-12/13/14:** Ahmed approved included-quota-only experiments, with
  smaller approved models first and larger candidates left explicitly
  pending if they do not fit. No new scores or provider allocation
  are implied by that approval.

### Included Colab Qwen3 embedding comparison

- **D2-05/12/17:** Completed the pinned Qwen3-Embedding-0.6B benchmark
  through the real Custom Python lab API on an included Colab Tesla T4.
  The [60 KB raw receipt](../../research/rag-security/experiments/results/raw/day12/CF-TRUSTED-QWEN3E06-PARAPHRASE-API-001.json)
  SHA-256 is `e986c2fa203a56df63ae4df205b6b342817644e88ae53a3a1d5e3e5317196afd`.
  All 117 requests (39 cases × 3 modes) completed in the final run
  with zero errors. At top-1 over 36 answerable cases, live BM25 scored
  16/36, Qwen dense 30/36, and Qwen hybrid 24/36. The preserved E5-large
  scored 30/36 dense and 22/36 hybrid over the same fixture and requested
  top-k. Qwen dense top-1 by language: English 12/12, Arabic 8/12,
  mixed Arabic/English 10/12; E5-large 11/12, 11/12, 8/12. Neither
  returned an empty list on any of the three unrelated cases in dense
  or hybrid mode. Those are retrieval observations, not abstention claims.
- Runtime: 28.07 s model load, 15.51 s final warm loopback suite,
  approximately 1.26 GB peak CUDA allocator usage. Hugging Face showed
  approximately 1.19 GB for safetensors; the local cache figure in raw
  includes linked files and is not a network-transfer measurement. Prior
  E5 used a different run environment; no cross-run latency claim.
  There were earlier failed attempts: the pre-existing API rejected the
  long multiline prefix, the comparison incorrectly equated requested k
  with result count, and the API response assertion still expected the
  full instruction after adding a short transport marker. The corrected
  notebook verifies the marker while forwarding the original instruction,
  and validates historical top-k from versioned source. The 39 cases
  are not independent held-out evidence. Colab reported no active session
  after cleanup; no model has been selected.
- **D1-05/06 verification:** the dedicated upgrade smoke passed (legacy
  Member to Viewer, owner continuity including cascades, scoped membership
  read/write). The first user-interface check reached Viewer inventory but
  encountered two elements with the same project name. Scope the assertion
  to the actual project table cell; final HTTP and browser results are pending.
