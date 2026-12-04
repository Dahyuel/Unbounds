# Day 2 model execution gate

Metadata checked against publisher-owned Hugging Face repos on 2026-12-04.
GB is decimal, weight files for a single native format only; tokenizer,
runtime caches and framework packages are extra. Metadata verification is
not a run, a license for other datasets, or a production recommendation.
The original Qwen2.5-1.5B baseline and prior experiment revisions remain
in the [candidate review](rag-lab-candidate-review.md).

| Stage | Publisher repo (revision pinned) | License | Native weights, GB | Execution gate |
|---|---|---|---:|---|
| embedding | [intfloat/multilingual-e5-small](https://huggingface.co/intfloat/multilingual-e5-small/tree/614241f622f53c4eeff9890bdc4f31cfecc418b3) | MIT | 0.471 | Historical Colab baseline; retest only if needed for identical cases. |
| embedding | [intfloat/multilingual-e5-large](https://huggingface.co/intfloat/multilingual-e5-large/tree/3d7cfbdacd47fdda877c5cd8a79fbcc4f2a574f3) | MIT | 2.240 | Existing live baseline; preserve results. |
| embedding | [BAAI/bge-m3](https://huggingface.co/BAAI/bge-m3/tree/5617a9f61b028005a4858fdac845db406aefb181) | MIT | 2.271 | Pinned native weight is .bin. Do not silently relax the safetensors-only run policy. Review publisher format and weights-only loader before running. |
| embedding | [Qwen/Qwen3-Embedding-0.6B](https://huggingface.co/Qwen/Qwen3-Embedding-0.6B/tree/97b0c614be4d77ee51c0cef4e5f07c00f9eb65b3) | Apache-2.0 | 1.192 | First free-GPU comparator; use official query-only instruction, normalize vectors, and freeze corpus, split and query instruction. |
| embedding | [Qwen/Qwen3-Embedding-4B](https://huggingface.co/Qwen/Qwen3-Embedding-4B/tree/5cf2132abc99cad020ac570b19d031efec650f2b) | Apache-2.0 | 8.044 | Preflight single-device memory, disk and remaining quota; record quantization separately if approved. |
| reranker | [BAAI/bge-reranker-v2-m3](https://huggingface.co/BAAI/bge-reranker-v2-m3/tree/953dc6f6f85a1b2dbfca4c34a2796e7dde08d41e) | Apache-2.0 | 2.271 | Existing live baseline; scores via sequence classification. |
| reranker | [Qwen/Qwen3-Reranker-0.6B](https://huggingface.co/Qwen/Qwen3-Reranker-0.6B/tree/e61197ed45024b0ed8a2d74b80b4d909f1255473) | Apache-2.0 | 1.192 | Use publisher prompt and last-token yes/no score; do not load with the BGE classifier. |
| reranker | [Qwen/Qwen3-Reranker-4B](https://huggingface.co/Qwen/Qwen3-Reranker-4B/tree/22e683669bc0f0bd69640a1354a6d0aebcfeede5) | Apache-2.0 | 8.044 | Same candidate pool/yes-no scoring; preflight memory, disk and quota. |
| generation | [Qwen/Qwen3.5-2B](https://huggingface.co/Qwen/Qwen3.5-2B/tree/15852e8c16360a2fea060d615a32b45270f8a8fc) | Apache-2.0 | 4.548 | Publisher architecture documented in Transformers 5.3.0; pin and verify before use. Record thinking and token limits. |
| generation | [Qwen/Qwen3.5-4B](https://huggingface.co/Qwen/Qwen3.5-4B/tree/851bf6e806efd8d0a36b00ddf55e13ccb7b8cd0a) | Apache-2.0 | 9.320 | Pin actual runtime and preflight memory before download. |
| generation | [Qwen/Qwen3.5-9B](https://huggingface.co/Qwen/Qwen3.5-9B/tree/c202236235762e1c871ad0ccb60c8ee5ba337b9a) | Apache-2.0 | 19.306 | Full weights alone exceed a single standard T4. Evaluate a separately recorded resource strategy; no substitute. |
| generation | [ibm-research/granite-4.0-h-3b-ar](https://huggingface.co/ibm-research/granite-4.0-h-3b-ar/tree/b32260f6a427527d0c38a463c656b8d3b8560c26) | Apache-2.0 | 6.794 | Publisher identity corresponding to Granite Arabic 3B nickname; test actual runtime and dialect slice. |
| generation | [google/gemma-4-E4B-it](https://huggingface.co/google/gemma-4-E4B-it/tree/4ecc2ba63bcac23ba4a767fc87025b1450f84c9c) | Apache-2.0 | 15.993 | Publisher instruction-tuned E4B candidate; name is not full weight size. Standard T4 no headroom at full precision. Keep adaptation or quantized results separately labeled. |

Start with Qwen3-Embedding-0.6B, then Qwen3-Reranker-0.6B as independent,
small comparisons. For embeddings freeze case IDs, input texts, corpus,
splits, retrieval top-K and hybrid fusion before collecting evidence.
Document each model's own query/passage instruction so equivalent prompts
are not confused with identical literal prefixes. For reranking replay the
same baseline candidate IDs in the same query order and report ordering
separately from candidate recall. Preserve complete failed rows rather than
counting a model error as an empty retrieval or successful abstention.

The Qwen3.5 and Gemma 4 model classes are documented in
[Transformers 5.3.0](https://huggingface.co/docs/transformers/v5.3.0/model_doc/qwen3_5)
and [5.5.0](https://huggingface.co/docs/transformers/v5.5.0/model_doc/gemma4),
respectively; these links do not establish minimal dependencies or a passing
Kaggle container. If a full candidate does not fit one GPU, distinguish
multi-device, CPU offload, and publisher-owned quantization; do not silently
swap checkpoints or pool different precision results. Keep weights in
the authorized free runtime, export only small receipts, and stop sessions.

The [trusted calibration set](../../research/rag-security/datasets/relevance/trusted-calibration-v1.json)
is a provisional debugging slice, not frozen held-out evidence. Gate model
selection on actually reviewed, independent held-out cases and keep
generation disabled by default.
