# Decision log: RAG research guardrails

## Status key

- **Approved** means the technical lead supplied the direction in the approved research brief.
- **Pending benchmark** means alternatives must be compared before selection.
- **Deferred** means out of the immediate meeting scope.
- **Needs approval** means the choice changes requirements, cost, access, or public exposure.

## Approved

| Decision | Direction |
| --- | --- |
| Repository | Keep the pnpm TypeScript/Python monorepo and independent landing app. |
| RAG module | Python/FastAPI service, separate workers, durable queue as the target architecture. |
| MVP inference | Local-only, with no hosted-provider fallback. |
| POC compatibility | Keep the current embedded assessment POC as a regression fixture. |
| Independent research | Build a separate controlled RAG target, isolated from production targets. |
| Synthetic data | Use synthetic sensitive records for Unbounds-owned cases. |
| Language coverage | English, Arabic, and mixed Arabic-English receive equal coverage and separate reporting. |
| Security outcomes | Missing capabilities are `not_testable`; failures and inconclusive results do not count as secure passes. |
| Evidence | PostgreSQL metadata and S3-compatible storage for larger artifacts are the target. |
| Reviews | Human review is required for uncertain and critical findings. |

## Pending benchmark

| Topic | Candidates |
| --- | --- |
| Queue | BullMQ with Redis, BullMQ with PostgreSQL only if official version support is verified, Procrastinate |
| Framework | Custom Python with reusable libraries, LangChain, LlamaIndex, Haystack |
| Retrieval | BM25, dense retrieval using exact NumPy or FAISS, hybrid retrieval |
| Reranking | None, BAAI/bge-reranker-v2-m3, Qwen3-Reranker-0.6B, Qwen3-Reranker-4B |
| Embeddings | multilingual-e5-small, multilingual-e5-large, bge-m3, Qwen3-Embedding-0.6B, Qwen3-Embedding-4B |
| Generation | Qwen3.5-2B, Qwen3.5-4B, Granite 4.0 H 3B Arabic, Gemma 4 E4B, Qwen3.5-9B |
| Local runtimes | llama.cpp Vulkan, Ollama, ONNX Runtime, CPU inference |
| Vector storage | Initial flat exact search, then Qdrant and pgvector |
| PDF reports | WeasyPrint and Playwright |

Exact repositories, revisions, availability, architecture compatibility, licenses, and memory requirements must be checked before any candidate is run. A name in this list is not proof that an artifact exists or is suitable.

## Deferred

- Kubernetes and full cloud production deployment.
- Broad shared infrastructure expansion unrelated to the RAG research meeting.
- Fine-tuning unless screening results show a meaningful benefit and the technical lead approves the experiment.
- Public release of datasets, notebooks, reports, or benchmark outputs.

## Needs approval

- Any paid inference or compute.
- Any local individual download larger than 500 MB.
- Any use of non-synthetic private data or external transmission of sensitive data.
- Final model, dataset, or research contribution claims.
- Any change to the 1,260-case target, language balance, or held-out split policy.

## Change history

- 2026-11-27 — Recorded approved research guardrails and unresolved benchmark choices from the technical lead's Day 1 and Day 2 briefs.
