# RAG MVP architecture and implementation status

## Approved shape

The RAG Security Assessment is a separate Python service with a FastAPI interface. A platform API authorizes a tenant-scoped assessment, records its lifecycle, and calls the module through a scoped service credential. A durable queue and independent workers are the intended production execution path. The target adapter must advertise capabilities and enforce an explicit testing scope. Evidence, evaluation verdicts, and standardized JSON/PDF reports remain separate concerns.

The shared platform owns identity, organization membership, project metadata, target metadata, audit events, and module registration. The RAG module owns assessment execution and private module behavior. Safe Harbor internals remain outside this work.

## Current implementation

| Area | Current state | Evidence |
| --- | --- | --- |
| Platform-to-RAG integration | Implemented for the controlled local assessment flow | `apps/platform-api/src`, `apps/rag-engine/app/main.py` |
| Orchestration | Partial. FastAPI endpoints create in-process tasks and persist run state | `apps/rag-engine/app/main.py` |
| Queue | Partial. Bounded process-local task registry; no restart recovery | `apps/rag-engine/app/main.py`, `docs/rag-poc-handoff.md` |
| Workers | Partial. Async tasks run inside the API process with a semaphore | `apps/rag-engine/app/main.py` |
| Attack engine | Partial. One fixed indirect-injection test document | `apps/rag-engine/app/target.py` |
| Target adapter | Partial. Controlled fixture plus restricted REST adapter code; public arbitrary targets are not enabled | `apps/rag-engine/app/target.py` |
| Evidence | Partial. Assessment case evidence is stored in PostgreSQL JSON | `apps/rag-engine/app/main.py`, platform migrations |
| Evaluation | Partial. Deterministic attendance-policy verdict for the POC | `apps/rag-engine/app/evaluation.py` |
| Reports | Partial. JSON export is present; PDF is not implemented | Dashboard RAG feature and POC handover |
| Independent research target | Day 2 reference implementation is separate from the production module | `research/rag-security/reference_app/` |

## Intended component boundaries

1. **Assessment orchestrator** accepts an authorized assessment, validates target capability and scope, plans cases, and persists lifecycle changes.
2. **Job queue** durably stores work, retries, cancellation requests, and idempotency keys. BullMQ interoperability remains unverified against the Python worker.
3. **Assessment workers** are separately runnable Python async processes with explicit concurrency and recovery behavior.
4. **Attack engine** combines versioned deterministic templates and optional local generation. It never expands the approved test scope.
5. **Target adapter** exposes explicit black-box, grey-box, or white-box capabilities and refuses operations it cannot prove are authorized.
6. **Evidence collector** records versioned, redacted evidence with content hashes and tenant access controls.
7. **Evaluation engine** combines deterministic rules and measured classifiers or judges; critical and uncertain results require human review.
8. **Report engine** emits a versioned result schema for dashboard and JSON, with PDF as a later output format.

## AI and data policy

The MVP uses local-only inference. OpenRouter remains disabled for local-only runs. There is no external fallback. The research reference target is isolated from the assessment POC and uses only synthetic cases by default. Model weights and raw private artifacts stay outside Git. Public dataset files require a verified dataset-specific license and revision before use.

## Decisions

- **Approved** — Python/FastAPI RAG module, independent async workers, durable queue as the goal, capability-based adapters, local-only deployed inference, PostgreSQL evidence metadata, S3-compatible large evidence, deterministic plus model-assisted evaluation, human review for uncertain or critical findings.
- **Pending benchmark** — BullMQ interoperability, Procrastinate, local inference runtimes, embedding and reranking candidates, framework choice, Qdrant versus pgvector, PDF renderer, Phoenix/Grafana resource profiles.
- **Deferred** — Kubernetes, production cloud deployment, broad Safe Harbor integration, signed air-gapped distribution.
- **Requires further approval** — final model selection, any paid compute or inference, public release of artifacts, changing research requirements or test scope.

## Mermaid view

```mermaid
flowchart LR
  User[Dashboard user] --> API[Shared NestJS API]
  API --> Auth[Better Auth and tenant authorization]
  API --> DB[(Shared PostgreSQL and RLS)]
  API -->|scoped service call| Orchestrator[Python FastAPI orchestrator]
  Orchestrator --> Queue[(Durable queue - pending)]
  Queue --> Workers[Python async workers - intended separate processes]
  Workers --> Attack[Template and local-generated attacks]
  Workers --> Adapter[Capability-based target adapter]
  Adapter --> Target[Authorized RAG target]
  Workers --> Eval[Hybrid evaluation engine]
  Workers --> Evidence[Versioned evidence collector]
  Evidence --> DB
  Evidence -. large artifacts .-> ObjectStore[(S3-compatible storage - pending)]
  Eval --> Report[Versioned report engine]
  Report --> API
  Reference[Independent research reference app] -. synthetic test traffic .-> Target
  SafeHarbor[Safe Harbor module] -. separate team boundary .-> API
```

The diagram distinguishes intended queue and object-storage components from the current in-process queue and PostgreSQL JSON evidence implementation.
