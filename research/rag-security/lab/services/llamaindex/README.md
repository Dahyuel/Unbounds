# LlamaIndex native BM25 service

This is an independent, model-free framework adapter. It uses LlamaIndex's `BM25Retriever` with actual LlamaIndex `TextNode` instances and the native BM25S scorer. It does not create an embedding model, LLM, vector index or remote client. It accepts only an already tenant-filtered document sequence; the shared API is responsible for selecting the authenticated tenant's data before invoking it.

## Version and API verification

- `llama-index-retrievers-bm25==0.8.0`, Python requirement `>=3.10,<4.0`, MIT licensed (PyPI package metadata, queried 2026-12-03): [PyPI release metadata](https://pypi.org/project/llama-index-retrievers-bm25/0.8.0/).
- The official LlamaIndex retriever guide demonstrates `from llama_index.retrievers.bm25 import BM25Retriever`, `BM25Retriever.from_defaults(nodes=..., similarity_top_k=...)`, then `.retrieve(query)` returning scored nodes: [BM25 Retriever guide](https://developers.llamaindex.ai/python/framework/integrations/retrievers/bm25_retriever/).
- The exact pinned integration dependency installs and native API tests run on Python 3.12.16. No model weights are installed.

## Shared API adapter

`retrieve(query, documents)` returns the input document fields and the native BM25S score, highest first. Scores are not normalized. This API intentionally does not impose top-K so the shared application layer can apply the same requested limit to all framework adapters. Equal-score documents are ordered by stable document ID. Native top-k can include zero-score rows; this adapter filters them using Unicode lexical overlap so unrelated content is not surfaced as a match. This overlap gate is common contract hygiene, not a second ranking pipeline. English stemming/stopword behavior comes from the pinned native integration defaults; mixed/Arabic quality has not been established by these basic tests and requires broader multilingual evaluation.

The standalone service delegates API routing, tenant-derived credentials, evidence storage, and common experiment contracts to `research/rag-security/lab/api/app.py`. Start it from the repository root, after installing the shared API and this integration's requirements into the same isolated environment:

```bash
python -m pip install -r research/rag-security/lab/api/requirements.txt
python -m pip install -r research/rag-security/lab/services/llamaindex/requirements.txt
export RAG_LAB_TENANT=synthetic-demo
export RAG_LAB_TOKEN="$(python -c 'import secrets; print(secrets.token_urlsafe(32))')"
export RAG_LAB_DB="$PWD/.data/rag-lab-llamaindex.sqlite3"
PYTHONPATH=research/rag-security/lab/api \
  python -m uvicorn service:app \
  --app-dir research/rag-security/lab/services/llamaindex \
  --host 127.0.0.1 --port 8013
```

No model, public dataset or hosted API is needed. `test_adapter.py` covers native ranking on English and mixed-Arabic synthetic records, tie behavior, score validity, no-match filtering, and malformed inputs.
