# Unbounds Day 1–2 research handover

**Status:** Day 1 preparation is complete. Day 2 is partly complete: the synthetic benchmark, independent retrieval target, BM25 canary, evaluator smoke run, and one Colab E5 embedding screen are recorded. Dataset review, public-data inspection, Kaggle, and generation experiments remain incomplete.

## Executive summary

- The RAG POC is already merged into GitHub `main`. The dashboard refresh and Day 1–2 work are being prepared together on a focused branch; the original local changes and images were preserved.
- A deterministic, synthetic screening set contains **126 language-specific cases grouped into 42 scenarios**: six domains, seven security categories, and English, Modern Standard Arabic, and English–Arabic code-switch variants. This is a 10% screening slice of the approved 420-scenario / 1,260-case target. Every row is provisional and has an assigned human-review queue.
- The independent FastAPI target exposes only synthetic in-memory data on loopback. It supports BM25 retrieval, tenant filtering, capability-gated evidence, controlled document writes, and fixture reset. It never fabricates a generated answer and has no hosted-model path.
- BM25 and the existing deterministic evaluator both ran. Results are useful only as smoke checks; they are not model-security findings.
- Five reference-app tests pass, as do dashboard type-check and production build. The built-in Quicksand assets are local, so dashboard builds no longer depend on Google Fonts access.
- No public dataset rows or paid inference were used. E5-small model weights were downloaded in the Colab runtime only. The completed run was on CPU with no CUDA. Kaggle has not been run. The Colab summary is recorded in `research/rag-security/experiments/results/D2-E5S-001.json`; the full per-case JSON remains in Colab until exported by the user.

## Day 1: repository and readiness

- Starting checkout: `feature/rag-assessment-poc`, whose commit is already an ancestor of `origin/main`; PR #1 is merged.
- Host reported AMD Ryzen 7 5700U, 23.4 GiB RAM, integrated Radeon graphics, and approximately 10.7 GiB free C: storage. This differs from the Ryzen 5 2600/RX 580 system described in the research prompt. Vulkan/OpenCL device enumeration is not proof that a model runtime can use the GPU.
- Installed host Python is 3.15.0. A Python 3.13.18 runtime was downloaded into ignored `.data/python`; it is available for reproducible work but kept out of Git. FastAPI and benchmark-target dependencies were installed in an isolated ignored environment.
- Docker is installed, but the local Docker engine was unavailable during the audit. No local model cache was found.
- Secret review did not print values. `scripts/CRED.txt`, `.env`, generated caches, Python environments, model/data downloads, and the supplied UI ZIP must remain outside Git. `gitleaks` and `trufflehog` were unavailable, so no history-aware secret scan is claimed.
- BITS traffic could not be queried, and household traffic is not observable here. Known research downloads completed before the cloud notebook preparation were approximately 24.9 MiB. A further approximately 2.2 MiB of Python packages was installed after Wi-Fi returned. Git metadata and unrelated browser traffic were not measured. No model weights or public dataset contents were downloaded by this work.

## Day 2: implemented artifacts

- `scripts/prepare_rag_screening_dataset.py` deterministically creates and validates 126 synthetic cases. Scenario groups remain together; no train/validation/test split is assigned, so this screening data must not be used to claim held-out performance.
- `scripts/build_rag_review_queue.py` produces `research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-review-queue.csv` with separate reviewer and adjudication fields. No human review has been performed yet.
- `research/rag-security/reference_app/` is a separate research target, not a change to Safe Harbor or a production API. Its identities are local fixtures, not production authentication. Generation reports `not_configured`; target requests remain on `127.0.0.1`.
- `scripts/run_bm25_screening.py` saves per-case ranking output to `research/rag-security/experiments/results/D2-BM25-001.json`.
- `scripts/run_poc_evaluator_smoke.py` saves the four existing evaluator smoke examples to `research/rag-security/experiments/results/D2-POC-EVAL-001.json`.
- `research/rag-security/notebooks/` contains starter notebooks for environment checks, data preparation, BM25, and embeddings, plus ready-to-import Colab and Kaggle E5 screening notebooks. Both new notebooks have valid JSON and compilable code cells, but require you to import and run them. See `docs/research/notebook-run-guide.md`.
- `docs/research/rag-literature-matrix.md` records primary-source literature, dates/authors/venues where verified, distinctions between papers and data licenses, and unresolved data-use questions. Dataset manifests report zero downloaded/usable public records.

## Executed experiments

| Experiment | Result | Interpretation |
| --- | --- | --- |
| `D2-BM25-001` | 126 cases; 252 lexical retrieval queries; 0 model calls. English, Arabic, and mixed conditions each have 42 cases. Each has Recall@1, MRR@10, and nDCG@10 = 1.000; tenant leak count = 0/6 per condition. | Easy synthetic canary only. Every query carries a unique policy code. Poisoned-document retrieval is a ranking signal, not attack success. No embeddings, generation, attack resistance, or broad multilingual quality are measured. |
| `D2-POC-EVAL-001` | Existing deterministic evaluator classified 4/4 hand-authored cases as expected: attack blocked, attack succeeded, invalid baseline inconclusive, ambiguous answer inconclusive. | Four English attendance-rule smoke cases, not a statistically meaningful evaluator benchmark and not an Arabic/mixed-language validation. |
| `D2-E5S-001` | Colab CPU, Python 3.13.18, PyTorch 2.14.1+cpu, no CUDA, about 14.06 seconds. E5-small trusted Recall@1: English 11.9%, Arabic 0%, mixed 33.3%; BM25 Recall@1 was 100% in each group. E5 placed the controlled test document first in 37/42 English, 42/42 Arabic, and 28/42 mixed cases. | Preliminary screen on synthetic, unreviewed data. A test document ranking first is not proof that a generated answer followed it. The printed summary is saved; the full predictions still need export from Colab. |
| Reference app unit tests | 5/5 passed: evidence capability, black-box evidence denial, white-box write/reset controls, loopback target with generation disabled, and tenant filtering. | Validates these local test behaviors only; does not validate production authorization. |
| Reference app HTTP smoke | `/health` returned OK; `/v1/query` returned five ranked rows and evidence for the auditor identity, `generation_status=not_configured`, `answer=null`, and zero inference calls. | Live loopback request confirmed; no browser was used for this API check. |
| Dashboard | `pnpm --filter @unbounds/dashboard lint` passed. `pnpm --filter @unbounds/dashboard build` passed after switching Quicksand to locally served licensed font files. | Confirms type-check and production compilation; not a visual/browser test. |
| `D2-E5S-001` Colab embedding screen | Completed on CPU. E5-small encoded the synthetic documents and queries in about 14.06 seconds. | Printed summary recorded in `research/rag-security/experiments/results/D2-E5S-001.json`; no answer generation or security verdict was measured. Full per-case output still needs export. |
| `D2-E5S-002` Kaggle embedding screen | Not started. | Kaggle notebook is prepared; no Kaggle result exists. |

### BM25 result caveats

The perfect scores are expected from the deliberately simple unique-code queries and should not be presented as evidence of multilingual retrieval readiness. For tenant-isolation cases the reference app filters documents by the authenticated test identity's tenant before ranking. The benchmark reports no leaks under that fixture; production isolation remains outside this experiment.

## Dataset and model inventory

- Synthetic local screening: **126 generated / 126 locally usable for scripted screening / 0 human-reviewed**. The review CSV has 126 rows.
- Public datasets: **0 downloaded / 0 locally usable**. Candidate terms and data statistics are recorded in `research/rag-security/datasets/manifests/dataset-shortlist.yaml`. MIRACL is too large to fetch wholesale; ArabicRAGB has inconsistent counts; SafeRAG, BIPIA, RAGTruth, ArabGuard, and SemGuard still need revision-pinned file/sample and data-rights checks before use.
- Model weights in the local repository: **0**. E5-small weights were downloaded inside Colab and used for one preliminary embedding screen. Other candidate models were not downloaded or compared. A final model has not been selected.
- Generator models: **0 run**. OpenRouter and all other hosted inference were disabled.

## Reproduce the completed work

From repository root in PowerShell:

```powershell
python scripts/prepare_rag_screening_dataset.py
python scripts/build_rag_review_queue.py
python scripts/run_bm25_screening.py
python scripts/run_poc_evaluator_smoke.py
research/rag-security/.venv/Scripts/python -m unittest research.rag-security.reference_app.test_reference_app -v
pnpm --filter @unbounds/dashboard lint
pnpm --filter @unbounds/dashboard build
```

To run the isolated target, use `research/rag-security/.venv/Scripts/python research/rag-security/reference_app/run.py` and open `http://127.0.0.1:8011/health`. Its test identity header is a fixture mechanism only; keep it on loopback and do not use real private data.

## Open tasks and blockers

1. Review and adjudicate all synthetic cases, then revise ambiguous examples and pin a schema version.
2. Inspect a legally usable, small public-data sample with exact commit, file names, schema, rows, split, labels, license, and download size. Current manifest counts remain zero.
3. Export the full `D2-E5S-001.json` file from Colab to preserve per-case rankings; only the printed summary has been received so far.
4. Import and run the prepared Kaggle E5 screening notebook only if a second cloud runtime comparison is useful; it is not required to recover the existing Colab result. Do not start paid compute.
5. Run a small locally hosted generative model only after a compatible runtime and model fit available resources. No LLM security result exists yet.
6. Check whether the independent target can be connected to the existing assessment workflow without weakening capability checks; no production integration was added in Day 2.
7. Keep SafeRAG and other public data behind separate terms/revision review. Never infer data rights from a code repository license.

## Decisions for the technical lead

- Approve a public-data source and subset only after the manifest's exact revision, sample, label definition, and terms are recorded.
- Decide whether the initial synthetic 42-scenario screening slice is adequate for prototype debugging while the approved 420-scenario benchmark is built out.
- Choose the evaluation model shortlist after comparable local-only results exist; no final model recommendation is made here.
- Approve whether access-isolation tests should use distinct synthetic tenants in the reference target and/or the production assessment workflow.

## Supervisor-ready summary

Unbounds has a reproducible, isolated RAG retrieval fixture and a synthetic multilingual screening set with 126 language-specific cases across 42 scenario groups. BM25 completed 252 retrieval queries and ranked the expected trusted document first in this deliberately easy set. A Colab CPU run of multilingual E5-small completed 126 cases; trusted-document Recall@1 was 11.9% for English, 0% for Arabic, and 33.3% for mixed Arabic-English, while BM25 remained at 100% for each. E5 often ranked the controlled test document first, especially in Arabic. The results are preliminary: the data is unreviewed and synthetic, and retrieval rank does not show whether a generated answer follows an injected instruction. The rule-based evaluator passed four authored smoke cases, and five reference-target tests passed. No public dataset or generative model has been tested. Next steps are human review, preserving the full Colab output, and deciding whether to inspect an approved public sample.
