# RAG cloud GPU experiment queue

**Status checked:** 2026-12-03. This ledger separates the completed Kaggle experiment from unrun candidates.

## Completed reference point

- `D2-E5S-001`: multilingual E5-small retrieval screen, recorded in `research/rag-security/experiments/results/D2-E5S-001.json`. The result reports 126 synthetic screening cases, CPU execution, and no generation. It is pending human review and is not a security claim.
- The E5-small result is preserved as-is; this queue does not rewrite it.

## Verified Kaggle run: D3-E5L-001

- `D3-E5L-001`: optional `intfloat/multilingual-e5-large` embedding-size comparison, notebook at `research/rag-security/notebooks/10_colab_kaggle_multilingual_e5_large.ipynb`. Model metadata checked against Hugging Face API/model card on 2026-12-03: immutable revision `3d7cfbdacd47fdda877c5cd8a79fbcc4f2a574f3`, license `mit`, `model.safetensors` 2,239,611,368 bytes (~2.24 GB). Weights were fetched only inside the Kaggle Tesla T4 session, which was then stopped. The research artifact and verification are recorded in [cloud-first progress](rag-cloud-first-progress.md). Fixture is the repository's 126-row synthetic screening JSONL, SHA-256 `30802f3fbbaf0ddb8d4c700166ab2ab33c6b39a507e3ef1853381cbd21593b8b`.
- This run is only meaningful as descriptive retrieval ranking. It uses normal queries and trusted reference documents, isolates corpora by language and tenant, and does not use poisoned/test documents or produce answer/security outcomes.
- To reproduce, use an included-quota GPU if one is offered. Notebook checks runtime resources before install/model loading and defaults to refusing CPU. Do not buy compute. Plan at least 6 GiB free disk and 5 GiB available RAM; actual platform limits are not guaranteed. Weight cache and runtime can be ephemeral; export only the small JSON/CSV/checkpoint artifacts to explicitly authorized persistent storage.

## Verified live model API

- `CF-TRUSTED-E5L-PARAPHRASE-API-001` used the same pinned E5-large on
  Kaggle T4 through the actual lab API; see [raw ranks](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-E5L-PARAPHRASE-API-001.json).
  Dense ranked 30/36 relevant documents first, hybrid 22/36. Neither
  uncalibrated model mode returned an empty list for the three unrelated
  queries. The browser's model transport and the GPU API were verified separately.

## Approved candidate validation completed

The [candidate notebook](../../research/rag-security/notebooks/12_cloud_optional_rerank_and_generation.ipynb)
leaves the test candidate blank for reproduction. Ahmed approved both candidates
for the lab experiment only. Both ran on included-quota Kaggle T4, and the
GPU sessions were stopped. See [measured results and factual review](rag-lab-candidate-review.md).

1. **Reranker:** [BAAI/bge-reranker-v2-m3](https://huggingface.co/BAAI/bge-reranker-v2-m3/tree/953dc6f6f85a1b2dbfca4c34a2796e7dde08d41e)
   (Apache-2.0; `model.safetensors` 2,271,071,852 bytes). Use only the
   original native BM25 candidates, then compare identical successful query
   IDs and report failures separately.
2. **Generator:** [Qwen/Qwen2.5-1.5B-Instruct](https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct/tree/fb163acb387a011a0cd205b259aa1b253299a05d)
   (Apache-2.0; `model.safetensors` about 3.09 GB). Exercise 12 normal
   questions from the synthetic fixture across English, Arabic, and mixed
   text, with one unrelated control per language. Record response failures,
   accepted citations and timing; review factual support by hand before
   stating answer quality. No tools are passed to the model.
3. **Fine-tuning:** not approved. Do not begin without explicit approval,
   reviewed data, resource estimate, retention plan, and evaluation split.

## Queue gate and evidence to record

Before each workload: approved model ID/revision/license, notebook checksum, runtime provider and actual GPU, available RAM/disk, package pins, data hash/split, cost status (free/paid), persistence path, and stop criteria. Preserve stdout/errors and completed artifact hashes. If unavailable or interrupted, record `not_run` or `interrupted`, not a fabricated measurement. Results belong in `research/rag-security/experiments/results/` only after user/cloud run evidence is reviewed. Never put model weights, credentials, dependency caches, private data, or large raw model outputs in Git.

## Official metadata links

- [Hugging Face model card](https://huggingface.co/intfloat/multilingual-e5-large)
- [Hugging Face pinned model files](https://huggingface.co/intfloat/multilingual-e5-large/tree/3d7cfbdacd47fdda877c5cd8a79fbcc4f2a574f3)
- [Hugging Face model API](https://huggingface.co/api/models/intfloat/multilingual-e5-large)

## Live integration smoke completed

On an included-quota Kaggle T4, Qwen generated the same source-linked
answer through all four native BM25 APIs. Headless Chromium also passed
the production-built dashboard flow on Custom Python after installing
the runtime Chromium system libraries. The pinned
[reproduction notebook](../../research/rag-security/notebooks/15_cloud_live_generation_smoke.ipynb)
has an opt-in for those system packages in a disposable hosted runtime.
See the [acceptance evidence and remaining limitations](rag-lab-release-handoff.md#live-inference-acceptance-smoke).
This single-query check does not change the generator's opt-in status.
