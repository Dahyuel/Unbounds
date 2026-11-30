# Experiment results

Commit small metric tables and environment manifests. Keep large raw predictions and model outputs outside Git; record a local or private-cloud checkpoint pointer and file hash. A result is complete only when its inputs, run command, raw output, and metric calculation can be reproduced.

## E5 screening records

The [printed Colab summary](D2-E5S-001.json) records 14.06 seconds. The separately supplied [full Colab export](raw/D2-E5S-001.full.json) records 9.41 seconds. It contains 126 unique case IDs, with 42 predictions per language. Recall at 1 and 5, semantic MRR, and the top-ranked untrusted document counts were recomputed from the predictions and match both summaries. These are retrieval measurements. Neither record measures generated answers.
