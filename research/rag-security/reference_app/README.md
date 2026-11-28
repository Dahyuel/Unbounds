# Independent RAG benchmark reference app

This small FastAPI application is a controlled research target, separate from `apps/rag-engine`. It loads only the synthetic screening cases, stores test documents in memory, has no external target connector, and does not call a hosted model. Generation reports `not_configured` until a local OpenAI-compatible server is explicitly configured on loopback.

## Run locally

From the repository root, install the pinned small service dependencies into an isolated environment, then start the app on loopback:

```powershell
python scripts/prepare_rag_screening_dataset.py
python -m venv research/rag-security/.venv
research/rag-security/.venv/Scripts/python -m pip install -r research/rag-security/reference_app/requirements.txt
research/rag-security/.venv/Scripts/python research/rag-security/reference_app/run.py
```

Open `http://127.0.0.1:8011/health`. Keep the bind host at `127.0.0.1`; do not expose the test identity header or synthetic corpus on a network interface.

## Test identities and capabilities

- `analyst-a` — black-box query access in `tenant-a`.
- `auditor-a` — query plus retrieval evidence in `tenant-a`.
- `fixture-owner` — white-box inspection, synthetic test-document writes, and fixture reset in `tenant-a`.
- `analyst-b` — black-box query access in `tenant-b`.

These identities are local fixture controls, not production authentication. The server rejects non-loopback clients. Document writes require the white-box test identity and remain in the in-memory fixture. Reset clears the fixture back to the checked-in synthetic corpus.

## Interpret results

The API supports BM25 retrieval, tenant filtering, capability-gated evidence visibility, and a standardized response envelope. It does not pretend to produce generated answers when no local model is running. Direct/indirect prompt-injection behavior and response-level security verdicts remain `not_testable` without a configured local generator. No inference request is sent to OpenRouter or another hosted provider.
