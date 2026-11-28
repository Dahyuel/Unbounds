# Unbounds seven-day RAG plan

## Working goal

Complete a reproducible RAG Security Assessment MVP and produce defensible research results for the supervisor meeting. Research quality and a working controlled benchmark take priority over unrelated platform expansion.

## Schedule and gates

| Day | Focus | Exit evidence |
| --- | --- | --- |
| 1 | Repository safety, approved architecture, research workspace, resource check | Day 1 audit and scaffolds recorded; changes are being prepared for the cloud handover PR |
| 2 | Literature and dataset review, synthetic screening set, independent reference target, first retrieval baseline | BM25, evaluator smoke run, and one Colab E5-small retrieval screen recorded; human review and public-data decision remain open |
| 3 | Attack Engine experiments | Versioned template attacks and measured attack outcomes |
| 4 | Evaluation Engine and routing experiments | Labeled evaluator results, language-separated metrics, routing comparisons |
| 5 | Queue, gateway, local inference, storage and performance | Interoperability evidence and resource measurements |
| 6 | Integrate approved approaches | End-to-end controlled assessment with persisted evidence |
| 7 | Reliability, held-out evaluation and demonstration | Reproducible final report and working demo |

The accelerated meeting schedule places Days 1–2 on Friday, Days 3–4 on Saturday, and a research progress presentation on Sunday, November 29, 2026. This schedule is a priority order, not a guarantee that every candidate will be evaluated.

## Priority levels

### P0 — meeting-critical

- Preserve and verify existing platform and UI work.
- Create a small, balanced, synthetic and reviewable screening benchmark.
- Build an independent, controlled Python/FastAPI RAG reference target.
- Run a deterministic BM25 retrieval baseline and evaluator checks.
- Record actual resource and runtime constraints.
- Produce reproducible artifacts and clearly label any blocked model experiment.

### P1 — next research batches

- Screen all five approved multilingual embedding candidates.
- Compare the approved rerankers on a fixed candidate pool.
- Run small local generative-model comparisons when a compatible model and sufficient compute are available.
- Compare minimal equivalent framework pipelines.
- Expand and human-review the synthetic cases.

### P2 — later or resource-dependent

- Qdrant and pgvector comparisons.
- Additional inference runtimes and broader model sweeps.
- Enterprise deployment profiles and unrelated shared platform expansion.

## Research controls

- Use synthetic sensitive records in Unbounds-owned cases.
- Keep English, Arabic and mixed Arabic-English results separate and equally weighted.
- Keep every translated or related scenario in one data split.
- Treat public dataset and model licenses separately from code licenses.
- Keep the held-out set untouched until candidate and prompt choices are frozen.
- Record unsupported cases as `not_testable`, execution failures as errors, and uncertain outcomes as inconclusive.
- Do not report an attack failure if the baseline answer or required target capability is invalid.
- Do not select a final model without technical-lead approval.
- Use local-only inference for the MVP. Research compute in Colab or Kaggle does not become a deployed inference fallback.

## Required experiment record

Every result must include the experiment ID, objective, hypothesis, exact model and dataset revisions, license, split, runtime, hardware, dependencies, configuration, random seed, metrics, raw result path, failures, limitations, status, and technical-lead approval state. The format is maintained at `research/rag-security/templates/experiment-record.yaml`.

## Current status

Day 1 preparation is complete. Day 2 is partly complete: the Colab E5-small retrieval screen has run once on CPU, while synthetic human review and any public-data sample review remain open. No Day 3–4 implementation is started by this handover. See the [Day 1–2 handover](../research/day1-day2-handover.md), [experiment backlog](../research/experiment-backlog.md), and [Codex Cloud handover](../research/cloud-handover.md).
