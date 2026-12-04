# Trusted synthetic relevance v1

18 fictional documents (six per language) and 39 manually labelled ordinary
queries: 36 answerable and three unrelated no-answer controls. The booking,
cancellation, repayment, renewal, return, and reservation policies deliberately
share terms. Some query variants paraphrase those terms in Arabic, English, or
both. Each query uses only the documents of its own language. No public dataset,
real information, or security payload was added.

Use `research/rag-security/lab/api/evaluate_relevance.py`: pass the framework,
`--fixture research/rag-security/datasets/relevance/trusted-relevance-v1.json`
and `--output <engine>.json` from the framework's pinned environment.
It reports fixture SHA-256, raw top-10 ranks, answerable Recall@1/5/10,
MRR@10, nDCG@10 and a separate no-answer empty-result count. Never compare raw
scores across frameworks. A corpus of six gives Recall@10 a low ceiling for
distinguishing methods, and three easy no-answer controls cannot measure false
positives robustly. This is descriptive development evidence, not a benchmark
for final model selection, multilingual generalization, or security.

## Preliminary calibration supplement (2026-12-04)

`trusted-calibration-v1.json` contains 36 additional ordinary synthetic
queries: 12 scenario families across the same six application domains,
one supported and one unsupported family per domain, each rendered in
English, Modern Standard Arabic, and mixed English/Egyptian Arabic.
A supported query needs two documents, so retrieving just one is partial
recall. Other relevant-looking policies can be distractors. All variants
stay in one `calibration` split. The labels and accompanying
`trusted-calibration-v1-review.csv` are provisional, with no independent
human reviews. Never count this as held-out evaluation or a reconstruction
of any missing historical worksheet. Author, review and freeze a separate
grouped holdout before using it to compare release candidates.

Fixture SHA-256:
`6f85f6852799319f04ba9834f2225164a87d463c9dfe9f61bb10222152c2743e`.
A Dot Cloud CPU smoke validated shape and grouping and ran all 36 queries
through the Custom Python BM25 evaluator. No public data or model was used.

For two matching raw retrieval results, generate the paired report and
per-language spreadsheet table without inference:

```bash
python research/rag-security/lab/api/summarize_retrieval.py \
  --run baseline=baseline.json --run candidate=candidate.json \
  --output summary.json --csv language-metrics.csv
```

Use `--fixture path/to/fixture.json` when its recorded SHA-256 matches both
runs and it supplies scenario family IDs. The report leaves confidence
intervals blank without known matching groups or with just one family.

The four native frameworks were also compared model-free on this
calibration set on December 4. Each produced 36 predictions and
recovered both labeled sources within five ranks on 14 of 18 answerable
cases. See the [raw results](../../experiments/results/raw/day12/trusted-calibration-001).
The 0/18 empty unrelated result is evidence that retrieval alone is not
calibrated abstention; it is not a security outcome.
