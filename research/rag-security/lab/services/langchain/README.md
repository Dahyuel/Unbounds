# LangChain research service

This is an independent LangChain-native BM25 retrieval target, separate from
the production assessment engine and the scientific reference app. It uses
LangChain Community's `BM25Retriever.from_documents(...)` and `invoke(...)`;
raw ranking scores are obtained from that retriever's `BM25Okapi` vectorizer.
The output scores are raw BM25 values, not probabilities. There is no model,
embedding download, hosted inference, remote target, or public dataset use.

The shared API's authentication and tenant scoping must filter documents before
calling this adapter. Do not expose this fixture service publicly. It is a
research adapter, not production authentication.

## Runtime and verification

The exact pins are `langchain-community==0.4.2` (MIT; declares Python
`>=3.10,<4.0`) and its optional native BM25 dependency `rank-bm25==0.2.2`.
Python 3.12 is supported by the declared LangChain Community version and was
used for the native adapter tests here. Install in a dedicated environment:

```bash
python3.12 -m pip install -r research/rag-security/lab/services/langchain/requirements.txt
python3.12 -m unittest discover -s research/rag-security/lab/services/langchain -p 'test_*.py' -v
```

Install the shared API requirements in the same environment, configure the tenant and token in the lab guide, and start the service with:

```bash
PYTHONPATH=research/rag-security/lab/api:research/rag-security/lab/services/langchain \
  python3.12 -m uvicorn service:app --app-dir research/rag-security/lab/services/langchain --host 127.0.0.1 --port 8012
```

Version and upstream API sources: [LangChain BM25Retriever API](https://reference.langchain.com/python/langchain-community/retrievers/bm25/BM25Retriever), [LangChain Community PyPI metadata](https://pypi.org/project/langchain-community/), [rank-bm25 0.2.2 PyPI metadata](https://pypi.org/project/rank-bm25/0.2.2/).
