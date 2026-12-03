# Native Haystack BM25 service

Haystack AI 2.29.0 (Apache-2.0, Python >=3.10) uses its native
`InMemoryDocumentStore` and `InMemoryBM25Retriever`. No models, embeddings,
generation or external services are started. Each call indexes only the snapshot
the lab API already authorized for that tenant. An overlap check discards unrelated
results without changing the native score. Scores are not comparable across
frameworks. The previous hardcoded demonstration tenant header is not used.

```bash
python3.12 -m venv .data/rag-haystack-venv
source .data/rag-haystack-venv/bin/activate
pip install -r research/rag-security/lab/api/requirements.txt \
  -r research/rag-security/lab/services/haystack/requirements.txt
# Configure RAG_LAB_TENANT and RAG_LAB_TOKEN as in the lab README.
PYTHONPATH=research/rag-security/lab/api python -m uvicorn service:app \
  --app-dir research/rag-security/lab/services/haystack --host 127.0.0.1 --port 8010
```

[Package metadata](https://pypi.org/project/haystack-ai/2.29.0/) ·
[Native retriever](https://docs.haystack.deepset.ai/docs/inmemorybm25retriever).
