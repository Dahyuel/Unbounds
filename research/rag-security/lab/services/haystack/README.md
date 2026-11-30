# Haystack research service

This service uses Haystack's native `InMemoryDocumentStore` and `InMemoryBM25Retriever` as a framework-native retrieval path. It accepts only synthetic documents supplied to the process and keeps them in memory. It has no model provider or external network connector.

The project pins `haystack-ai` 2.29.0, a Python package distributed under Apache-2.0. Confirmed upstream APIs are documented at https://docs.haystack.deepset.ai/docs/inmemorybm25retriever and https://docs.haystack.deepset.ai/docs/inmemorydocumentstore. Version and Python 3.12 installation must be checked in the cloud runtime before claiming the service is runnable.

Install this service's requirements in its own Python 3.12 environment, then run `uvicorn service:app --host 127.0.0.1 --port 8113` from this directory. Tenant filtering is applied in the framework retriever using document metadata filters. This local scaffold uses fixed synthetic tenant headers for development and must not be used as production authentication.
