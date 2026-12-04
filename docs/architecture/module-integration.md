# Module integration

ModuleContractV1 describes identity, version, status, enabled state, capabilities, configuration requirements and authorized entry points. RAG Assessment is available through the dashboard and a private FastAPI runtime. Safe Harbor remains a registry definition without an installed runtime. Target registration stores metadata and never makes network requests. The POC adds a distinct `controlled-local-rag` adapter type for its fixed fictional university fixture; the generic REST adapter is not enabled for arbitrary registrations. MCP proposals belong under research/mcp until reviewed.


## Registry and authenticated health are separate

`GET /api/v1/modules` continues to describe registered modules and
dashboard destinations; it is not a live readiness check. A signed-in
platform user can call `GET /api/v1/modules/rag-assessment/health` to check
the existing local RAG runtime explicitly. The endpoint reports
`unconfigured`, `ready`, or `unavailable`. A ready response means the
configured local service responded to its authenticated availability
contract; `inferenceConfigured` is a configuration flag, not evidence
that inference ran or passed. The endpoint returns no token, model ID,
host address, tenant data, or target identity. It does not contact a
registered target or trigger an assessment. Safe Harbor and MCP have
no new health routing here.
