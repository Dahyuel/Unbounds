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
