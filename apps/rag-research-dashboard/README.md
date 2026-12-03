# RAG research dashboard

This dashboard is a separate Next.js app for the controlled RAG research lab. It uses the Unbounds icon and locally served Quicksand font. It does not replace or route through the production dashboard.

## Run

From the repository root, start it with `pnpm --filter @unbounds/rag-research-dashboard dev` and open `http://localhost:3004`.

The dashboard connects to the research API through a same-origin, path-allowlisted Next.js proxy. Set `RAG_LAB_API_URL` in the server environment if the API is not at `http://127.0.0.1:8010`. The browser user enters the workspace bearer token for each page session; it is kept in React memory only, not local storage or cookies. The proxy only forwards the documented research endpoints, uses a 10-second timeout, and disables caching.

Use **Add 3 synthetic examples** to insert the dashboard's small fictional documents into the connected tenant. Submit a query to create a BM25 experiment and inspect its saved history, ranked sources, citation IDs, trace counts, and evidence hash. The results are retrieval-only: no generated answer or security verdict is produced. Frameworks are listed as available only when the API reports them available. This does not replace the reference RAG app or the production assessment engine.

For authorized synthetic files, the dashboard accepts nonempty TXT, MD, CSV, PDF and DOCX files up to 1 MiB, using the API to extract and validate content. Reuse a document ID when importing a replacement revision. Use **Find revisions** for a known ID after deleting it from active retrieval. Saved experiments are not removed by document deletion. **Export evidence JSON** downloads the selected experiment and its evidence hash.
