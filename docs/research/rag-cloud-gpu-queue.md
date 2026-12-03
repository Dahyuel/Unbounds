# RAG cloud GPU experiment queue

**Status checked:** 2026-12-03. This ledger separates the completed Kaggle experiment from unrun candidates.

## Completed reference point

- `D2-E5S-001`: multilingual E5-small retrieval screen, recorded in `research/rag-security/experiments/results/D2-E5S-001.json`. The result reports 126 synthetic screening cases, CPU execution, and no generation. It is pending human review and is not a security claim.
- The E5-small result is preserved as-is; this queue does not rewrite it.

## Verified Kaggle run: D3-E5L-001

- `D3-E5L-001`: optional `intfloat/multilingual-e5-large` embedding-size comparison, notebook at `research/rag-security/notebooks/10_colab_kaggle_multilingual_e5_large.ipynb`. Model metadata checked against Hugging Face API/model card on 2026-12-03: immutable revision `3d7cfbdacd47fdda877c5cd8a79fbcc4f2a574f3`, license `mit`, `model.safetensors` 2,239,611,368 bytes (~2.24 GB). Weights were fetched only inside the Kaggle Tesla T4 session, which was then stopped. The research artifact and verification are recorded in [cloud-first progress](rag-cloud-first-progress.md). Fixture is the repository's 126-row synthetic screening JSONL, SHA-256 `30802f3fbbaf0ddb8d4c700166ab2ab33c6b39a507e3ef1853381cbd21593b8b`.
- This run is only meaningful as descriptive retrieval ranking. It uses normal queries and trusted reference documents, isolates corpora by language and tenant, and does not use poisoned/test documents or produce answer/security outcomes.
- To reproduce, use an included-quota GPU if one is offered. Notebook checks runtime resources before install/model loading and defaults to refusing CPU. Do not buy compute. Plan at least 6 GiB free disk and 5 GiB available RAM; actual platform limits are not guaranteed. Weight cache and runtime can be ephemeral; export only the small JSON/CSV/checkpoint artifacts to explicitly authorized persistent storage.

## Later candidates, not authorized or validated here

1. **Reranker comparison:** choose a candidate and pin exact revision/license only after Ahmed approves the model choice and resource footprint. Use normal query + trusted candidate passages only, tenant/language boundaries, fixed candidate set and deterministic ranking metrics. No reranker weights downloaded, no GPU result exists.
2. **Generation quality/latency study:** separate approval and protocol required for a generator, prompt, answer references and safe output handling. Keep normal QA separate from security testing; human review should precede any quality claims. No generator or weights selected/downloaded/run.
3. **Fine-tuning:** not approved; do not begin without explicit approval, reviewed data, resource estimate, retention/security plan and evaluation split.

## Queue gate and evidence to record

Before each workload: approved model ID/revision/license, notebook checksum, runtime provider and actual GPU, available RAM/disk, package pins, data hash/split, cost status (free/paid), persistence path, and stop criteria. Preserve stdout/errors and completed artifact hashes. If unavailable or interrupted, record `not_run` or `interrupted`, not a fabricated measurement. Results belong in `research/rag-security/experiments/results/` only after user/cloud run evidence is reviewed. Never put model weights, credentials, dependency caches, private data, or large raw model outputs in Git.

## Official metadata links

- [Hugging Face model card](https://huggingface.co/intfloat/multilingual-e5-large)
- [Hugging Face pinned model files](https://huggingface.co/intfloat/multilingual-e5-large/tree/3d7cfbdacd47fdda877c5cd8a79fbcc4f2a574f3)
- [Hugging Face model API](https://huggingface.co/api/models/intfloat/multilingual-e5-large)
