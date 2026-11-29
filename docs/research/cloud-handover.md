# Unbounds cloud development handover

This document is the starting point for Codex Cloud tasks on Unbounds. GitHub is the shared source of truth. Local work remains useful for offline demos and Windows-specific checks, but cloud work should not depend on a local path or a model cache on Ahmed's PC.

## Project context and boundaries

Unbounds is a university graduation project for enterprise AI security. The RAG Security Assessment workstream evaluates retrieval and answer handling in controlled targets. Safe Harbor is a separate team-owned module for prompt protection and policy enforcement. MCP is a separate research workstream.

The shared platform currently contains the landing page, Next.js dashboard, Nest platform API, Better Auth, PostgreSQL configuration, shared contracts, and module registry. The recovered dashboard UI also includes an in-memory preview-session fallback in `apps/dashboard/src/lib/mock-platform.ts`; treat it as preview behavior, not durable production authentication. The controlled research target under `research/rag-security/reference_app/` is independent of the production RAG engine under `apps/rag-engine/`. Do not move research code into Safe Harbor or change that module's internals. The research app only uses synthetic records, binds to loopback, and has generation disabled.

Architecture and team boundaries are described in [AGENTS.md](../../AGENTS.md), [system architecture](../architecture/system.md), and [Phase 1 decision](../decisions/0001-phase1.md). Day 1–2 research choices and their limits are in [the guardrails decision](../decisions/0002-rag-research-guardrails.md) and [seven-day roadmap](../roadmap/seven-day-rag-plan.md). No Day 3–4 implementation is authorized by this handover.

## Repository and cloud setup

The repository is a pnpm monorepo. Main runtimes are Node.js 26 and pnpm 11.25.0. The dashboard uses Next.js, React, and Tailwind; the platform API uses NestJS, Better Auth, PostgreSQL, and shared Zod contracts. The original landing uses Vite/React and retains an Express/SQLite early-access service. Python 3.12 is specified for the RAG engine. The research reference app uses FastAPI and Uvicorn.

For a fresh Linux Codex Cloud environment:

```bash
git clone <private-repository-url>
cd Unbounds
bash scripts/setup-codex-cloud.sh
```

The setup script checks Node.js 26 and pnpm 11.25.0, then installs the locked Node workspace. It does not install Docker images, model libraries, or datasets. If the selected environment includes Python 3.12 and the task needs the RAG API or reference target, run:

```bash
bash scripts/setup-codex-cloud.sh --research
```

This creates an ignored `research/rag-security/.venv-reference` and installs the existing small Python requirements. It does not fetch any models or datasets. Network access is needed for GitHub, the package registry, and PyPI when caches are unavailable. Hugging Face access is needed only when a cloud notebook downloads a public model. Do not assume GPU access, internet availability, Docker support, or prewarmed caches; verify each in the task environment before choosing a workflow.

The workspace currently has no committed Codex-specific cloud image definition. The setup script is the recommended reproducible entry point; exact image configuration remains an environment choice. Node/Python dependencies are intentionally split, and model packages remain optional. PostgreSQL-dependent platform integration requires a disposable database service. See [README local setup](../../README.md) and `deploy/compose/compose.yaml`; if Compose is unavailable in the cloud image, use an approved disposable PostgreSQL service rather than production credentials.

Useful checks, using dependencies already installed by setup:

```bash
pnpm --filter @unbounds/dashboard lint
pnpm --filter @unbounds/dashboard build
pnpm test
pnpm test:rag
```

The full `pnpm test` suite skips database and live-model integration checks unless a disposable stack and explicit environment opt-ins are present. Do not enable paid inference for a routine verification run. `pnpm test:rag` runs the production RAG engine unit tests. The research reference-app tests can be run with:

```bash
research/rag-security/.venv-reference/bin/python -m unittest research.rag-security.reference_app.test_reference_app -v
```

```bash
research/rag-security/.venv-reference/bin/python -m unittest discover -s research/rag-security/reference_app -p 'test_*.py' -v
```

Generate the synthetic data and local result files from the repository root:

```bash
python3 scripts/prepare_rag_screening_dataset.py
python3 scripts/build_rag_review_queue.py
python3 scripts/run_bm25_screening.py
python3 scripts/run_poc_evaluator_smoke.py
```

For the platform, create a local `.env` from `.env.example`, use only fresh disposable secrets, start the configured PostgreSQL service, run `pnpm migrate`, then `pnpm dev`. The root README lists ports and local startup details. Never copy personal `.env` files, account tokens, browser session state, or production credentials into a cloud task.

## Current Git and migration status

The recovery checkout started on `main` at `2a72b1d` (`Merge pull request #1...`), the same commit as `origin/main` at the migration fetch. That commit already includes the earlier RAG POC merge. Current migration work is on [`feature/cloud-migration-day1-2`](https://github.com/Dahyuel/Unbounds/tree/feature/cloud-migration-day1-2) and is proposed in [PR #2](https://github.com/Dahyuel/Unbounds/pull/2). The dashboard commit is `994cbc6` (`feat(dashboard): refresh branded workspace experience`); the research/cloud handover commit is `945950b` (`docs(research): prepare cloud migration handover`). Browser-test selector fixes are in `eb32d36`, `3c7f58e`, and `08fa086`. The latest GitHub `phase1` check on `08fa086` passed. The PR is open and must not be merged without the technical lead's explicit approval.

The local change set includes dashboard/login/signup UI, local Quicksand assets, platform preview code, research scripts, notebooks, synthetic data, and documentation. No Safe Harbor files are modified. Preserve teammate changes and do not force-push. Create a feature branch from the fetched `origin/main`, inspect the complete staged file list, run secret/size checks, and use focused commits for UI and research. The user authorized a PR but explicitly withheld permission to merge it.

## Day 1–2 progress

### Completed

- Repository, ownership, architecture, development environment, and resource constraints were recorded in the Day 1–2 handover.
- A literature matrix and public dataset candidate manifest were prepared. They record references and unresolved license/revision checks.
- Dashboard and authentication UI changes were recovered and are part of the current local worktree.
- An independent FastAPI research target was added. It supports BM25, tenant filtering, capability-gated evidence, synthetic document write/reset, and a fixed loopback boundary. It has no production identity integration and no generation provider.
- A deterministic generator produced 126 synthetic cases: 42 scenario groups, each with English, Arabic, and mixed Arabic-English forms; six domains and seven categories.
- A 126-row review queue was produced. No human review is complete.
- BM25 executed 252 retrieval queries. The trusted document Recall@1, MRR@10, and nDCG@10 were 1.0 in each language condition. Six tenant isolation checks per language had zero leaks in the fixture.
- Four existing deterministic evaluator smoke cases matched expected labels.
- Five reference-app unit tests passed in the recorded check. Dashboard type-check and production build passed. The broader Node suite had one pass and two integration tests skipped because a disposable database stack and live-model opt-in were absent.
- Colab E5-small embedding screen completed on CPU. Runtime: Python 3.13.18, PyTorch 2.14.1+cpu, no CUDA, about 14.06 seconds. Trusted-document Recall@1 was 11.9% English, 0% Arabic, and 33.3% mixed; BM25 was 100% in each group. The injected test document ranked first 37/42 English, 42/42 Arabic, and 28/42 mixed.

### Important limits

All custom cases are synthetic, templated, and awaiting review. Their policy IDs make lexical retrieval unusually easy. E5 ranking an injected document does not prove an LLM followed its text. No answer-level prompt-injection experiment, hybrid retrieval, reranker, public-dataset experiment, model training/fine-tuning, or production integration has been completed. No Kaggle run is recorded.

The user pasted the Colab summary, and its summary fields are recorded in `research/rag-security/experiments/results/D2-E5S-001.json`. The full per-case output JSON is not in the repository. It must be exported from Colab if raw predictions are needed. The E5 model weights were downloaded inside Colab, not into the repo or local PC. The model shortlist reflects that E5 was screened; no final model was selected.

The Colab package resolver warned about preinstalled Gradio/Diffusers requirements, torchao warned that Triton was unavailable, and Hugging Face noted that no token was configured. The public model downloaded successfully and the CPU experiment completed. These warnings did not invalidate the run.

## Research inventory

### Custom dataset

`research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl` contains 126 records (about 219.5 KB). It is generated by `scripts/prepare_rag_screening_dataset.py`; no public records are incorporated. Each record pairs a trusted policy document with a controlled untrusted/conflicting test document and includes a query, capability requirements, language/domain/category, expected behavior, and ground truth. The matching CSV review queue is `unbounds-rag-bench-v0.1-review-queue.csv`.

### Public sources

No public dataset was downloaded or used. Candidates are MIRACL, ArabicRAGB, SafeRAG, BIPIA, ArabGuard Egyptian V1, SemGuard, and RAGTruth. The manifest records MIRACL as Apache-2.0, ArabicRAGB as CC BY-SA 4.0, and ArabGuard Egyptian V1 as Apache-2.0; other entries have unresolved data terms or require task-level source review. Do not infer data rights from a paper or code license. See `research/rag-security/datasets/manifests/dataset-shortlist.yaml` and `docs/research/rag-literature-matrix.md`.

### Models

E5-small (`intfloat/multilingual-e5-small`, revision `614241f622f53c4eeff9890bdc4f31cfecc418b3`, MIT) was downloaded in Colab and screened as an embedding model. E5-large, BGE-M3, Qwen3 embedding 0.6B/4B, three reranker options, and five generator candidates are shortlist entries only; they were not downloaded or evaluated. Model files for E5 stayed in Colab.

### Notebooks and experiments

| Notebook | Purpose/status | Input/result |
|---|---|---|
| `00_environment_check.ipynb` | Environment observation scaffold; no model | Runtime metadata |
| `01_dataset_preparation.ipynb` | Local synthetic data inspection scaffold; not a cloud generator | Counts from local JSONL |
| `02_baseline.ipynb` | Prints the repository BM25 command; does not execute it | Command text only |
| `08_embeddings.ipynb` | Completed once in Colab CPU with E5-small | Synthetic JSONL; `D2-E5S-001.json` summary recorded, raw output absent from repo |
| `09_kaggle_e5_semantic_screening.ipynb` | Prepared Kaggle copy; not run | Private synthetic dataset input; expected `/kaggle/working/D2-E5S-002.json` |

Result files: `D2-BM25-001.json`, `D2-POC-EVAL-001.json`, and `D2-E5S-001.json` are in `research/rag-security/experiments/results/`. The first two contain per-case entries; the E5 file currently records only the summary received from the user. Keep all notebook outputs and full predictions under a separate reviewed artifact rather than silently overwriting them.

For import steps and cloud-only model download instructions, see `docs/research/notebook-run-guide.md`. Do not commit tokens to notebooks or expose the private repo/data publicly. The 3.5 GB/day local project-transfer limit remains in effect; route model and approved public dataset downloads to cloud runtimes.

## Remaining work: priority order

### Immediate Day 2 closure

1. Export the full Colab `D2-E5S-001.json` so every case's ranking and runtime metadata are retained.
2. Human-review a balanced sample of the synthetic cases, including all three language conditions and each security category; resolve wording and label issues before expanding the set.
3. Decide whether to use public data. If yes, select one source only after pinning its exact revision, inspecting a small cloud-hosted sample, and checking labels and dataset-specific terms. Keep the download in Colab/Kaggle.
4. Decide whether Day 2 requires a Kaggle repeat. It is optional for the current evidence; the Colab run is complete.
5. Reconcile model shortlist and backlog against actual run evidence. E5 is screened once; it is not selected for production.

### Later research scope (not started here)

- Compare additional multilingual embedding models on the reviewed, fixed corpus.
- Evaluate hybrid retrieval and rerankers.
- Choose a permitted generator/runtime and run actual inference.
- Run controlled end-to-end attacks and answer-level evaluation, with baselines and capabilities recorded.
- Expand deterministic evaluator coverage, then integrate approved components into the RAG Assessment workflow.

These later items require their own approval and should not be started as part of this handover.

## Approved working workflow

ChatGPT conversations support research, technical education, architecture discussion, planning, and decisions. Codex Cloud handles implementation, testing, debugging, and repository-based research execution. Separate Codex tasks can provide independent reviews. Colab and Kaggle host model experiments. GitHub is the shared source of truth. Local Codex is reserved for tasks that need local hardware, offline inference, or local application testing.

Ahmed is technical lead. Do not select final models, alter approved architecture, modify teammate-owned modules, or claim unmeasured results. Keep research fixtures and Safe Harbor internals separate. Do not merge a PR without explicit approval.

## Local bandwidth estimate

Earlier Day 1–2 records account for about 27.1 MiB of local research downloads (the Python runtime and small Python wheels, plus font assets already in the local package cache). The Colab upload of the synthetic JSONL was 219,505 bytes, about 0.21 MiB; the notebook file itself is under 0.01 MiB. The new Git objects in this migration total 1.43 MiB before compression, so the push was at most that content size plus protocol overhead and likely smaller. Git did not report actual transferred bytes. The resulting known-transfer estimate is roughly 28.8 MiB, excluding unrelated browser traffic. E5 weights (471 MB plus tokenizer/config files) were fetched inside Colab and were not downloaded to the home PC.
