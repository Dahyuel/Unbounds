# RAG security research workspace

This workspace holds the independent, controlled research target and its reproducible artifacts. The production assessment engine remains under `apps/rag-engine`; this folder does not import its internal code or enable external targets.

## Layout

- `notebooks/` — environment and local baseline scaffolds, plus Colab and Kaggle E5 screening notebooks.
- [`docs/research/notebook-run-guide.md`](../../../docs/research/notebook-run-guide.md) — import and run instructions for the Colab and Kaggle E5 screening notebooks.
- `datasets/manifests/` — public source and license records.
- `datasets/screening/` — small synthetic cases safe to version.
- `experiments/configs/` — reproducible experiment settings.
- `experiments/results/` — small metrics, manifests, and raw-output pointers.
- `models/cards/` — model revision, license, and resource notes.
- `evaluation/rubrics/` — outcome definitions and reviewer guidance.
- `analysis/` — research notes and meeting reports.
- `templates/` — common experiment record format.
- `reference_app/` — isolated Python/FastAPI benchmark application.

## Artifact policy

Commit source code, manifests, synthetic data, small metrics, and reproducibility metadata. Keep model weights, large datasets, private data, cloud credentials, session material, and large raw outputs outside Git. Use the experiment record template for every run. Public-data licenses must be checked independently from the repository's software license.

## Current limits

The deterministic BM25 screen and one multilingual E5-small embedding run in Colab are recorded. The Colab run used CPU and synthetic unreviewed data; it did not test generated answers. No model weights are cached in this repository, no public dataset rows have been downloaded, and no paid API is configured for this research app. Kaggle is prepared but unrun. Unsupported generation or security checks must be reported as `not_testable`, not as secure results.

## Cloud GPU experiment queue

See [`docs/research/rag-cloud-gpu-queue.md`](../../../docs/research/rag-cloud-gpu-queue.md) for prepared-but-unrun E5-large comparison and the queued reranker/generation work. The E5-small experiment remains the only completed embedding run; no large model weights are in the repository.
