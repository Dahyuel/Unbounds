# Unbounds RAG research lab

This workspace runs controlled retrieval experiments against synthetic documents. It is separate from the production assessment engine and the Safe Harbor module.

## Service layout

- `api/` contains the versioned lab API and the custom Python BM25 implementation.
- `services/` contains independent optional framework services.
- `dashboard/` contains the separate research interface.
- `data/` is local persistent development data and is ignored by Git.

The API binds to loopback by default. It requires a lab bearer token and a tenant identifier from server configuration. The synthetic reference target remains the existing scientific baseline. Local model integrations are off unless an administrator explicitly configures a loopback endpoint.

See `docs/architecture.md` for routes and the current implementation boundary. This early lab version measures retrieval and tenant filtering. It does not produce security verdicts.
