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
| Browser workflow and model controls | [Cloud CI](https://github.com/Dahyuel/Unbounds/actions/runs/47174603755) passed model-free Compose and no-pull replay, and Chromium verified model controls and abstention against local deterministic model doubles. |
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

## Live inference acceptance smoke

The [reproduction notebook](../../research/rag-security/notebooks/15_cloud_live_generation_smoke.ipynb)
used the actual lab source at `853bbbd` and Qwen2.5-1.5B on a Kaggle T4.
The four independently installed services each ran native BM25 over the
same synthetic policy, obtained a real cited answer via loopback, saved
the run, retrieved it under the original tenant, and returned 404 to a
second tenant. The [native API receipt](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-LIVE-GENERATION-SMOKE-001.json)
preserves the first browser launch failure: Chromium lacked
`libatk-1.0.so.0`. Linux browser binaries had installed; the system
libraries had not.

After installing Playwright's standard Chromium system dependencies in
the disposable runtime and matching the dashboard's actual Connect
button label, [the real Chromium follow-up](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-LIVE-GENERATION-BROWSER-001.json)
passed. Chromium connected to the production-built research UI, started
a new saved experiment using the Custom Python service, and displayed
both requested facts and citation `en-receipt`. The run verified a
separate real GPU generation call for the browser action. Both receipts
are from the same Kaggle session; it was stopped after downloading only
the JSON outputs.

| Receipt | SHA-256 |
|---|---|
| Four APIs; initial Chromium failure | `9edd905b8b7e3c7a47479a42039e96c4fa9ba9abbdfac08e4c9c7cbc15e6ce1d` |
| Passing Chromium and Custom follow-up | `0a8c8f4c4754776c336cfa6160152d22c4d33f6edbbd9c0554802bea53511583` |

## Before expanding beyond the demo

- Keep model-free BM25 as the deployment default. Generated answer
  quality and abstention need a larger labeled holdout, particularly
  Arabic and mixed-language questions, before enabling generation by
  default. Do not reuse the nine questions as a tuning and release set.
- This browser smoke verifies one synthetic Qwen path with Custom
  Python; the other three services were tested through HTTP, not
  individually through Chromium. Dense and reranking browser controls
  remain verified with doubles; their real models were measured
  separately through Custom Python.
- The Linux model-free stack passed Compose and no-pull replay in CI.
  Physical air-gap installation, Windows, and local GPU benchmarks were
  not exercised. Colab notebooks are portable; free GPU allocation
  failed on the attempted Colab session.
- Keep release review on this dedicated branch; no pull requests were
  merged. The production RAG assessment engine and Safe Harbor were not
  changed. Research credentials are not production IAM.
