# RAG research experiment backlog

## P0 — first meeting results

| ID | Experiment | Status | Exit evidence |
| --- | --- | --- | --- |
| D2-01 | Verify research runtime and cached artifacts | Complete | Day 1–2 handover with actual hardware and cache result |
| D2-02 | Literature and public-dataset source review | Partial | Primary-paper matrix and candidate list are updated; exact public dataset revisions, samples, and data rights remain unverified; no public rows were downloaded |
| D2-03 | Build a balanced synthetic screening set | Complete for screening | 126 language cases / 42 grouped scenarios and a 126-row human-review queue; all labels remain provisional |
| D2-04 | Implement independent reference RAG target | Complete for a retrieval fixture | Loopback FastAPI target, BM25, tenant filter, capability-gated evidence, in-memory writes/reset; generation is explicitly disabled |
| D2-05 | Run deterministic BM25 retrieval baseline | Complete, screening only | Raw predictions in `D2-BM25-001.json`; intentionally easy lexical canary, not a security result |
| D2-06 | Run deterministic evaluator on labeled examples | Complete, smoke only | `D2-POC-EVAL-001.json`; 4/4 hand-authored English cases; not statistical or multilingual validation |
| D2-07 | Run multilingual embedding baseline | Completed, preliminary screening | Colab E5-small run on CPU; summary in `research/rag-security/experiments/results/D2-E5S-001.json`; the separate 9.41-second export contains raw per-case output |
| D2-08 | Run local generative model smoke test | Blocked by model/runtime | No local generator or compatible inference stack; hosted inference is not authorized |
| D2-09 | Colab/Kaggle GPU and entitlement check | Partially verified | Colab run completed on CPU (`torch 2.14.1+cpu`, no CUDA); Kaggle and free GPU availability remain unverified |
| D2-10 | Public dataset subset inspection | Blocked pending rights/revision check | All public dataset local counts remain zero; candidate manifest records required checks |

## P1 — breadth after the first baseline

- All five embedding candidates on identical corpus, query set, and language partitions.
- No reranker versus the three shortlisted reranker candidates on the same retrieval pool.
- Generative candidate screening with identical settings and local runtime measurements.
- Minimal framework comparisons without four separate production applications.
- Expand custom benchmark coverage from 42 to the approved 420 underlying scenarios after review; keep all three language variants together.

## P2 — resource-dependent

- Qdrant and pgvector after exact dense retrieval is stable.
- Runtime comparisons beyond the first feasible local/cloud path.
- Larger dataset slices after license review and transfer budget confirmation.

## Status rules

`Pending`, `Running`, `Checkpointed`, `Completed`, `Failed`, `Blocked by compute`, `Blocked by bandwidth`, `Awaiting approval`.

Only an executed run with recorded output and configuration counts as completed. For D2-E5S-001, the user supplied the printed summary, which is recorded locally; the separate 9.41-second export contains 126 predictions. A notebook scaffold or literature review is not an experiment result.

## Current finalization status (2026-12-04)

Earlier "not run" entries in this file describe the original handover.
Consult the [cloud lab handoff](rag-lab-release-handoff.md) for measured
Kaggle and generation results, and the
[Day 1–2 finalization checklist](day1-day2-finalization.md) for current status,
exact prerequisites and remaining work. Historical entries are preserved.
