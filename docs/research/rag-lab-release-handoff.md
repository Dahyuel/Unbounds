# Unbounds research lab handover

This is the controlled synthetic RAG research lab. It is not the production
RAG Security Assessment engine, does not change Safe Harbor, and does not
certify any model or framework as secure.

## Start from a clean workspace

1. Check out `feature/rag-lab-cloud-first`. Use the [startup guide](../../research/rag-security/lab/README.md).
   For the dashboard, Custom Python API and PostgreSQL together, use the
   [Compose guide](../../research/rag-security/lab/deploy/compose.md).
   Only the dashboard is published, on local port 3004. Generate fresh
   dummy workspace credentials; never reuse production credentials.
2. In the dashboard, connect with the disposable operator token, seed
   synthetic examples, and run a BM25 query. Inspect the returned
   document references, then save and export the evidence JSON.
3. To compare a framework, run its native service in a separately pinned
   Python environment with different research storage. Point the same
   dashboard at that service and reconnect. Import explicitly selected
   evidence exports for comparison. A local import is not server-verified.
4. The [offline guide](../../research/rag-security/lab/deploy/offline.md)
   covers export checksums and no-pull startup of the model-free Compose
   stack. [CI](https://github.com/Dahyuel/Unbounds/actions/runs/47163112876)
   verified checksums, reloaded all three images and passed both Chromium
   tests with no build or image pull. This verifies Linux Docker,
   not Windows or offline inference. Do not commit the archive or use a
   real customer database.

## Evidence available now

| Area | What to rely on |
|---|---|
| Browser workflow and model controls | [Cloud CI](https://github.com/Dahyuel/Unbounds/actions/runs/47167506034) passed model-free Compose and no-pull replay, and Chromium verified model controls and abstention against local deterministic model doubles. |
| Four native BM25 APIs | [Shared contract and startup commands](../../research/rag-security/lab/README.md). Each native engine has its own adapter and dependencies. |
| Tenant and document isolation | Disposable PostgreSQL restricted-role checks and the API's reader grants. Research roles are not production IAM. |
| Live E5-large embeddings | [Kaggle artifact](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-E5L-PARAPHRASE-API-001.json): live local API requests, actual T4 inference, and evidence isolation. Browser integration and GPU inference were verified separately. |
| Model-free offline Compose | [Verified no-pull replay](https://github.com/Dahyuel/Unbounds/actions/runs/47163112876): imported images, Chromium workflow, PostgreSQL. |
| BGE reranking | [Kaggle artifact](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-OPEN-CANDIDATE-001-rerank.json): 39/39 successful HTTP requests, 30/36 relevant documents first. |
| Experimental abstention and generator | [Qwen factual review](rag-lab-candidate-review.md) and [latest verification log](rag-cloud-first-progress.md). Generation is opt-in and the dense cutoff has no calibrated default. |

## Interpret the current experiment

The harder fixture contains 36 answerable queries and three unrelated controls.
Dense E5-large ranked 30 correct documents first, hybrid ranked 22, while
each native BM25 adapter ranked 16 first. All dense/hybrid runs returned
results for the three unrelated controls. A manual cosine cutoff can be
tested for dense retrieval but has no calibrated default. Do not select a
production threshold or model from this tiny synthetic fixture alone.

The single-evidence Qwen control improved fully supported answers from
4/9 to 6/9, but still missed three questions and rejected one of three
unrelated controls. Generation remains experimental and disabled by
default. See the [manual review](rag-lab-candidate-review.md#single-evidence-generator-control-on-kaggle-t4).
