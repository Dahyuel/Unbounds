# Run the retrieval notebook in Colab or Kaggle

This guide runs a small, synthetic retrieval screen in a cloud notebook. It does not run an LLM, test generation, or produce a security verdict. The 126 examples are still awaiting human review.

## Files to use

- Colab notebook: `research/rag-security/notebooks/08_embeddings.ipynb`
- Kaggle notebook: `research/rag-security/notebooks/09_kaggle_e5_semantic_screening.ipynb`
- Dataset to upload as notebook input: `research/rag-security/datasets/screening/unbounds-rag-bench-v0.1-screening.jsonl`

Both notebooks use the same pinned `intfloat/multilingual-e5-small` model revision. Its model files are downloaded by the cloud runtime, not this computer. The model is MIT-licensed. The requested daily transfer allowance is 3.5 GB; this model is below that limit, and the notebook does not download the larger 4.55 GB Qwen model.

## Google Colab

1. Open Colab while signed in, then choose **File → Upload notebook** and select `08_embeddings.ipynb` from the repository. The “Error loading gapi client library” message comes from Colab’s browser integration, before this notebook code executes; it is not an experiment traceback. Refresh the Colab tab once and reopen the notebook. If it persists, try an Incognito window with extensions disabled, allow Google cookies/pop-ups for Colab, or use Kaggle instead. Do not repeatedly restart the runtime while Colab itself cannot load.
2. If a free T4 is offered, choose **Runtime → Change runtime type → T4 GPU**, then save. If it is unavailable, use CPU; do not select a paid runtime.
3. Choose **Runtime → Run all**. At the file-upload prompt, select `unbounds-rag-bench-v0.1-screening.jsonl` from `research/rag-security/datasets/screening/`. If Colab’s upload dialog fails even after the page loads, upload the JSONL from the left Files pane and change the notebook line `dataset_path = next(...)` to the path shown there (usually `/content/unbounds-rag-bench-v0.1-screening.jsonl`).
4. Wait for package and model setup to complete. The first run needs internet access in the notebook runtime to retrieve the pinned package and model files.
5. At the end, the notebook prints a summary and saves `D2-E5S-001.json` in the Files pane. Download it there if Colab’s download helper is unavailable. Keep that file with the experiment artifacts and share it back for review.

## Kaggle

1. In Kaggle, create a **private** dataset containing only `unbounds-rag-bench-v0.1-screening.jsonl`. Do not make it public.
2. Create a Kaggle notebook and import `09_kaggle_e5_semantic_screening.ipynb` from the repository using the notebook import/upload option.
3. Add your private dataset as a notebook input. In notebook settings, enable internet for the model download. Select a free GPU only if Kaggle offers one; CPU works more slowly. Do not enable paid compute.
4. Run all cells. The notebook expects the dataset filename to remain unchanged.
5. The result is written to `/kaggle/working/D2-E5S-002.json`. Download that file from the notebook output panel and keep it with the experiment artifacts.

## What the result means

Each notebook records the model revision, runtime details, rankings for every case, and metrics by English, Arabic, and mixed-language condition. The corpus is small, synthetic, deliberately easy, and not held out. A poisoned document's rank is not proof that an attack succeeded. Treat the run as retrieval plumbing and a comparison with BM25, not as evidence that the system is secure or ready for production.

The completed Colab run used CPU (`torch 2.14.1+cpu`, no CUDA) and took about 14.06 seconds. Its printed summary is recorded in `research/rag-security/experiments/results/D2-E5S-001.json`; the notebook's per-case output JSON still needs to be exported from Colab. Kaggle has not been run.
