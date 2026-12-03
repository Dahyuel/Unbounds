# Laptop to desktop migration handover

**Prepared:** 3 December 2026  
**Repository:** `https://github.com/Dahyuel/Unbounds`  
**Local checkout:** `C:\Users\ahmed\Downloads\unbounds-day2-work`

## Git state at handover

The current branch is `feature/rag-research-lab` at `bf468d8d50f1f8f1b883d6fe88ac42f67032fc61`. Its cached tracking ref `origin/feature/rag-research-lab` points to the same commit. `git status` was clean, with no untracked files, staged changes, or unpushed commits. There are no stashes. `git worktree list` showed only this checkout.

The cached refs also show `feature/cloud-migration-day1-2` at `0d0810a8112d91583ab1198168a382a77c75f8b0` and `main` at `2a72b1d`. These were the last fetched remote hashes. A fresh `git fetch origin --prune` failed because this laptop could not resolve `github.com`, so the hashes are not confirmed against GitHub at handover time. Earlier in this session, GitHub CLI reported PR #2 open from `feature/cloud-migration-day1-2` to `main`, at `https://github.com/Dahyuel/Unbounds/pull/2`. Its live status also needs a fresh check from the desktop.

Relevant local branches are `main`, `feature/cloud-migration-day1-2`, and `feature/rag-research-lab`. Do not merge PR #2, delete branches, force-push, or modify Safe Harbor during migration.

## Previous cloud work and rollback boundary

The lab branch is a descendant of the unmerged cloud migration branch. The migration branch’s changes relative to `main` are commits `994cbc6`, `945950b`, `b564c14`, `eb32d36`, `3c7f58e`, `08fa086`, `af73dec`, `1c53ad4`, and `0d0810a`.

The exact lab-only commits after the migration branch are:

| Commit | Change | Classification |
| --- | --- | --- |
| `82b861d` | Stores the user-provided full E5 output and reconciles its summary and handover records | Research evidence and documentation to preserve |
| `bf468d8` | Adds the research dashboard preview, custom API foundation, preliminary Haystack service, and workspace lockfile entries | Partial research lab implementation |

`git diff --name-status 2a72b1d..origin/feature/cloud-migration-day1-2` showed the earlier migration branch added and changed the branded platform dashboard, local Quicksand font and logo assets, authentication preview behavior, dashboard tests, Day 1–2 research material, synthetic data, notebooks, scripts, cloud setup instructions, and handover documentation. No production RAG engine or Safe Harbor files are changed by commits `82b861d` or `bf468d8`.

The earlier branch combines shared platform UI work with research and cloud documentation. There is no confirmed single commit that cleanly isolates every cloud-only change. Treat `994cbc6` as a shared dashboard/UI change, not disposable cloud setup. Treat `82b861d` as required research evidence. `bf468d8` is a partial lab implementation. If the desktop goal is to remove cloud-specific development setup, review files individually. Do not reset or revert the branch wholesale. Exact file inventory for the migration branch is recoverable with `git diff --name-status 2a72b1d..feature/cloud-migration-day1-2`.

### Classification guide

- **Cloud-specific:** `scripts/setup-codex-cloud.sh`, `docs/research/cloud-handover.md`, cloud workflow notes in `AGENTS.md`, and cloud CI/bandwidth documentation. Review each before changing.
- **Research lab:** `research/rag-security/`, the custom lab API, Haystack scaffold, and `apps/rag-research-dashboard/`.
- **Research evidence:** synthetic screening data, benchmark outputs, E5 output, evaluator smoke output, manifests, and experiment records. Preserve these.
- **Shared platform:** `apps/dashboard/` branding, auth screens, charts, and dashboard UX. Preserve unless the technical lead requests a specific change.
- **Teammate-owned:** Safe Harbor internals under `modules/safe-harbor/`. Do not modify.
- **Unrelated:** No unrelated files were found in the two lab commits. The complete migration branch itself includes both research and shared UI work, so classification by commit alone is not a safe rollback method.

## Research evidence inventory

All listed artifacts are tracked in Git at the current lab commit. They were therefore committed and present in the last cached remote branch. SHA-256 values below are from this checkout.

| Artifact | Bytes | SHA-256 | Notes |
| --- | ---: | --- | --- |
| `research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl` | 219,505 | `fb242c6e4ee52b27c75ea98bd78d124a1ecb6235bddafe007ce376e50340073d` | 126 generated synthetic cases, 42 each for English, Arabic, and mixed Arabic-English |
| `research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-review-queue.csv` | 87,178 | `65affc5f4286564962092195f9b5f24495ec1c1652d525f224ee9176b66e77f0` | Generated 126-row queue; not completed human-review evidence |
| `research/rag-security/experiments/results/D2-BM25-001.json` | 207,017 | `2c1f681bd6c9203046a184b781d83afcad2872e1844e9b26357524366d7ed763` | Real lexical retrieval screen; intentionally easy synthetic cases |
| `research/rag-security/experiments/results/D2-E5S-001.json` | 2,465 | `106735212321dd315baddd661ba40bb53ec049cb2c858f2d570b5303d3c5e239` | Printed summary recording about 14.06 seconds |
| `research/rag-security/experiments/results/raw/D2-E5S-001.full.json` | 66,282 | `cf6afb97af92703d56fc6b8acf88ee0a9313d4579fb3c119cc775a195a1d8a08` | User-supplied full export recording 9.4149 seconds; metrics were checked against 126 predictions |
| `research/rag-security/experiments/results/D2-POC-EVAL-001.json` | 1,155 | `3a35df3883c2ca69808706d66a23380b712647ba9f2b45154129fc4f779bb654` | Four deterministic evaluator smoke cases |
| `research/rag-security/datasets/manifests/dataset-shortlist.yaml` | 4,331 | `03a07786d60ef6bb86afde0d50faf2237bc7400137755674d55c1595fab80f54` | Public dataset candidates and unresolved rights/revision checks; no dataset downloaded |
| `research/rag-security/models/cards/shortlist.yaml` | 4,481 | `9013a8e1ba9895ffb92b9691adf8bd907f7353d5112d0463c3b204327efc97f4` | Candidate list; no final model selection |

The E5 summary and full export describe separate Colab executions. Preserve both timings. The embedding run is a retrieval experiment, not answer generation or a security verdict. E5-small model weights were downloaded inside Colab. No weights are present in this repository. No public dataset was downloaded or used. No Kaggle execution, model training, or fine-tuning is recorded. The 21-case human-review worksheet was not found in this checkout or the checked Downloads/attachment locations; the user deferred it. Do not recreate it.

## Notebooks and experiments

| Notebook | Purpose | Recorded state |
| --- | --- | --- |
| `research/rag-security/notebooks/00_environment_check.ipynb` | Check notebook runtime | Prepared; no result record found |
| `research/rag-security/notebooks/01_dataset_preparation.ipynb` | Prepare synthetic screening data | Prepared; repository script is the reproducible generator |
| `research/rag-security/notebooks/02_baseline.ipynb` | Retrieval baseline scaffold | Prepared; BM25 was executed via the repository script |
| `research/rag-security/notebooks/08_embeddings.ipynb` | E5-small embedding retrieval screen | Colab CPU execution completed; full and summary outputs are preserved |
| `research/rag-security/notebooks/09_kaggle_e5_semantic_screening.ipynb` | Optional Kaggle E5 comparison | Prepared, not run; do not repeat the completed E5 experiment without a new reason |

The Day 1–2 handover records 252 BM25 queries with Recall@1, MRR@10, and nDCG@10 of 1.0 for each language group. Unique policy codes make this an easy lexical canary. The evaluator smoke test matched expected labels for four authored English examples. The E5 screen had lower trusted-document Recall@1 than BM25. A test document ranking first does not show that a model followed its content. These are screening results on synthetic data without a held-out split.

The Colab run log included package resolver and missing Triton/HF token warnings. The run completed on CPU. The local notebook guide still has older wording that says the full E5 output needs exporting; the lab handover and results README have the corrected status.

## Actual implementation status

| Component | State at `bf468d8` |
| --- | --- |
| Production RAG assessment POC | Implemented as a small controlled flow in `apps/rag-engine/`; uses a fixed fictional policy target, OpenRouter client in the existing production POC configuration, deterministic evaluation, tenant-scoped PostgreSQL writes, and an in-process async queue. This is separate from the lab. |
| Independent reference RAG | Implemented and previously recorded as tested. FastAPI, synthetic in-memory documents, BM25, tenant fixtures, capability-gated evidence, reset, and no configured generation by default. |
| Custom research API | Partial. Bearer token and one server-configured tenant, JSON file storage, BM25 query, document create/list/delete, health and framework availability. It lacks shared platform auth/membership integration, ingestion, experiments/results persistence, versions/chunking, dense/hybrid retrieval, citations, generation, and complete profile behavior. |
| Haystack service | Partial scaffold. Native Haystack in-memory document store and BM25 retriever over synthetic fixtures. Not verified in Python 3.12 and uses a fixed development tenant header. |
| LangChain service | Not implemented at this commit. |
| LlamaIndex service | Not implemented at this commit. |
| Research dashboard | Implemented as a separate preview app on port 3004. Displays dataset/framework status. Its run controls are disabled because the API is not connected. Dashboard type-check and production build were reported passing by the implementing agent. |
| File ingestion | Not implemented. |
| Dense/hybrid retrieval and reranking | Not implemented. |
| Local generation | Not implemented in the lab. No automatic model download or hosted inference path exists in the lab. |
| Security profiles | Not implemented. The custom API contains an unused `RAG_LAB_PROFILE` setting. |
| Experiments, evidence, and results API | Not implemented beyond static preview and baseline result artifacts. |
| Lab deployment | No lab Compose or Codespaces configuration was added. Existing platform Compose is for PostgreSQL and the production RAG engine. |
| End-to-end lab tests | Not completed. One attempted API test failed because the active Python 3.15 environment had no FastAPI installed. |

The dashboard agent reported `pnpm --filter @unbounds/rag-research-dashboard lint` and `build` passing before commit. The reference-app five-test pass and production dashboard checks are documented in Day 1–2 handover. They have not been rerun in this migration audit. Do not describe the lab as production-ready.

## Architecture and decisions to preserve

The monorepo uses pnpm with TypeScript applications, a Vite/React landing, a Next.js dashboard, a NestJS/Better Auth API, PostgreSQL migrations and shared Zod contracts. The platform owns authentication, memberships, organizations, projects, target metadata, audit events, and module registration. The RAG engine is a separate Python/FastAPI service. Safe Harbor remains a separate team-owned module. The reference research app and new lab are not production assessment services.

Approved RAG direction includes Python/FastAPI, async workers, a durable queue as the target, local-only inference for the MVP, capability-based target access, synthetic data, separate English/Arabic/mixed reporting, PostgreSQL metadata, S3-compatible large evidence, and human review for uncertain or critical findings. BullMQ interoperability, retrieval/model candidates, reranking, vector storage, local runtimes, and PDF tooling remain under evaluation. No final model is selected.

The current lab API uses a single configured tenant and token rather than the platform's user and membership authorization. Do not treat it as secure shared tenant authentication. The Haystack fixture header is also development-only. The lab may not weaken Unbounds authentication, tenant checks, host restrictions, or reset boundaries.

Candidate model names and dataset references live in their manifests. No candidates beyond E5-small were downloaded or benchmarked. No public dataset rows were used. Any new framework dependencies need exact version, Python 3.12 support, license, and native API checks before integration claims are made.

## Laptop environment and recreation

Observed versions are Node.js `v26.11.1`, pnpm `11.25.0`, Python `3.15.0`, Docker `29.8.2`, and Docker Compose `v5.5.1`. The project specifies Python 3.12 for the RAG engine. The laptop interpreter is not the target test version. The Docker CLI exists, but engine availability was not rechecked for this handover.

The repository has `pnpm-lock.yaml`, per-app package manifests, `apps/rag-engine/requirements.txt`, `research/rag-security/reference_app/requirements.txt`, and the preliminary lab API/Haystack requirements. Run `pnpm install --frozen-lockfile` on the desktop. Install Python dependencies in isolated Python 3.12 environments. No machine-learning packages were installed by the lab work in this laptop session. Exact fresh-install download totals were not measured. `pnpm-lock.yaml` and Python requirement files allow the desktop to recreate dependencies. No cache transfer is required.

Environment variable names appear in `.env.example` and `apps/rag-engine/.env.example`. They include database credentials/URLs, Better Auth secret, dashboard/API URLs, RAG engine token/URL, OpenRouter key/base URL/model, concurrency/timeouts/retry limits, test flags, ports, and lab token/tenant/data/profile settings. Never copy actual `.env` values into the handover or commit them. The committed application port guidance is landing 3001, dashboard 3002, API 3003, engine 8000, with PostgreSQL 55432 in Compose. Research dashboard preview uses 3004. The lab API has no checked-in Compose profile.

Platform local startup is documented in the root README: install locked Node packages, create fresh local env files, start Compose, migrate, then run `pnpm dev`. The lab dashboard can be started with `pnpm --filter @unbounds/rag-research-dashboard dev`. Lab API dependencies and execution need to be documented and verified by the desktop session. Do not copy local model caches or credentials. No manual personal file transfer is currently identified beyond any user-owned `.env` needed for a local demo, which must be recreated with fresh secrets.

## GitHub and network limits

GitHub CLI was authenticated earlier in this chat. On 3 December, local Git operations failed DNS resolution for `github.com`; the remote hashes therefore reflect the last cached refs. The working tree has no outstanding changes at this handover. This document has not yet been committed or pushed. Once network access returns, commit it on `feature/rag-research-lab`, push without force, fetch remote refs, verify the new remote hash, and check PR #2 state. Do not infer current remote status from cache.

## Desktop first steps

1. Open the repository in desktop Codex and verify `feature/rag-research-lab` from GitHub before editing.
2. Fetch branches and compare the remote head with `bf468d8`. If the remote is ahead, inspect and preserve those commits.
3. Read `AGENTS.md`, this handover, `docs/research/cloud-handover.md`, and `docs/research/day1-day2-handover.md`.
4. Recreate dependencies using Node 26, pnpm 11.25.0, and Python 3.12. Keep model weights in Colab/Kaggle only.
5. Decide precisely which cloud-specific setup files to remove, if any. Preserve the dashboard branding and Day 1–2 artifacts. Do not roll back by resetting to `main`.
6. Continue the lab with independently runnable framework services, shared contracts, safe ingestion, persistent tenant-scoped storage, and a connected dashboard. Verify each framework's official version, license, Python 3.12 compatibility, and native API.
7. Run supported checks and record failures, skips, and actual outcomes. Do not rerun E5 or Kaggle without a new experiment decision.

## Verification still required

- Fresh Git fetch and live GitHub PR/branch status.
- Commit and push this handover after network connectivity is restored.
- Python 3.12 dependency install and lab API tests.
- Framework service version/runtime checks and tests.
- Research dashboard recheck from the new desktop.
- No external dataset, model or inference experiment is required for the migration.
