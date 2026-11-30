# RAG research dashboard

This dashboard is a separate Next.js app for the controlled RAG research lab. It uses the Unbounds icon and locally served Quicksand font. It does not replace or route through the production dashboard.

## Run

From the repository root, start it with `pnpm --filter @unbounds/rag-research-dashboard dev` and open `http://localhost:3004`.

The page currently presents the synthetic screening dataset and the supported BM25 baseline. The experiment form is a preview and does not submit runs because the shared research API is not connected yet. LangChain, LlamaIndex, Haystack, dense retrieval, hybrid retrieval, generation, and the three security profiles are marked unavailable until their services are implemented and tested.
