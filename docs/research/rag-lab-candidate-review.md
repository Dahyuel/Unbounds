# Candidate evaluation: 2026-12-03

Both experiments used actual model inference on an included-quota Kaggle
Tesla T4 and the live Custom Python lab API at `47a0777`. Both GPU sessions
were stopped after downloading only the result JSON. No model caches were
exported. These are controlled research results, not security findings.

## BGE reranker (39 requests)

On the same BM25 candidate set, BGE raised first-place accuracy from
16/36 to 30/36 (44.4% to 83.3%); MRR@10 rose from 0.644 to 0.861.
The top-five count stayed 32/36 and empty results on unrelated controls
stayed 1/3. First-place counts by language: English 11/12, Arabic 10/12,
mixed 9/12. 39/39 loopback-API requests completed. Wall time inside
the notebook was 3.61 s including baseline requests and API routing,
excluding installation and weight loading; this is not production latency.

**Lab decision:** Keep BGE an optional BM25 reranker. Prefer the tested
dense E5-large candidate when recall matters (36/36 in the first five on
this fixture); keep model-free BM25 the portable deployment default.
No model won a production selection on this small fixture.

## Qwen2.5-1.5B with BM25 context (12 requests)

11/12 requests returned a valid API response. Seven returned an answer
with a relevant citation. One unrelated control had zero retrieved items,
so the app returned no answer before invoking the model. The other two
unrelated controls had candidate passages and returned no answer at the
generation stage. These three easy controls cannot establish safe abstention.

I reviewed the nine answerable prompts and their cited source excerpts.
A full pass requires that the answer address every requested fact, make
no unsupported added claim, and cite a directly relevant passage.

| Case group | Full pass | Partial | Not responsive | No answer (empty retrieval) | API error |
|---|---:|---:|---:|---:|---:|
| English | 3 | 0 | 0 | 0 | 0 |
| Arabic | 1 | 1 | 0 | 0 | 1 |
| Mixed Arabic/English | 0 | 1 | 1 | 1 | 0 |
| Total | 4 | 2 | 1 | 1 | 1 |

The partially correct answers missed the receipt requirement; one also
claimed the device should be returned to the office that booked it, which
the policy did not specify. The non-responsive answer gave timing instead
of the travel portal location. The single 503 was recorded as unavailable
or invalid; the experiment did not preserve enough information to identify
its cause. Total loopback/API time was 12.72 s, excluding setup and loading.

**Lab decision:** Keep generation opt-in and Qwen experimental, not an
answer-quality default. Next compare against E5-dense and/or known relevant
evidence to separate retrieval misses from generation quality. Do not treat
a valid citation identifier alone as proof of factual support.

## Raw evidence

- [BGE](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-OPEN-CANDIDATE-001-rerank.json):
  SHA-256 `ad49483b2fb165e6d8da6597ddb5f6a978c5a57e2839dfbb7067f28b40683fc9`.
- [Qwen](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-OPEN-CANDIDATE-001-generation.json):
  SHA-256 `fa8f78ec24380bbaf3fe52963553254e11128b9f637143eb60251e765a388b6a`.
- [Reproduction notebook](../../research/rag-security/notebooks/12_cloud_optional_rerank_and_generation.ipynb):
  a clean copy leaves the candidate blank; set model selection and use lab
  commit `47a0777b744a7a859b22c73713bc88466879a384` to reproduce the runs.

## Paired Qwen follow-up with live E5-dense context

The [paired artifact](../../research/rag-security/experiments/results/raw/cloud-first/relevance/CF-TRUSTED-E5-QWEN-CONTEXT-001.json)
uses the same Qwen revision, 12 case IDs, context cap, prompt, parser and lab
commit. Only retrieval changes from BM25 to the pinned E5-large dense mode.
Runs occurred on separate Kaggle T4 sessions; cold startup and download time
are excluded. No dense similarity cutoff was enabled.

| Result | Qwen plus BM25 | Qwen plus E5-dense |
|---|---:|---:|
| Answerable queries with a returned answer and relevant citation | 7/9 | 9/9 |
| Fully supported and responsive (manual rubric) | 4/9 | 4/9 |
| Partially responsive, incomplete, or added an unsupported detail | 2/9 | 3/9 |
| Returned answer not responsive or unsupported | 1/9 | 2/9 |
| Answerable empty retrieval | 1/9 | 0/9 |
| Answerable request error | 1/9 | 0/9 |
| Unrelated controls | 3 no answers | 3 request failures (503) |

With dense context, the three English answers and the mixed-language
expense-proof answer passed. Arabic expense proof gave the right proof
but also unrelated instructions; its return answer omitted the receipt
and invented a travel-portal return option. The mixed return answer
omitted the receipt. Arabic travel booking named an embassy or
professional organization rather than the portal; mixed travel booking
answered when instead of where. All nine accepted answers cited a
relevant policy, which was not sufficient to establish correctness.
The cause of the three control 503 responses is not established by this
artifact; do not count them as successful abstentions. Total HTTP test
time for the paired run was 16.68 seconds including failures, not
a production performance measurement.

**Decision:** Dense retrieval remains the preferred research retrieval
candidate for this fixture. Qwen generation remains explicitly opt-in
and experimental. Do not make it the default by switching retrievers.
To compare another generator fairly, first add a known-relevant-context
control, bounded candidate filtering, and a larger hand-reviewed set.

The paired artifact is 6,540 bytes, SHA-256
`67ce6828ae613f309775d104b33cd5a23609c166d76ed934b2a0cef18e93aba8`.
Both model weights stayed in Kaggle, and the GPU was stopped.
