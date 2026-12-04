# Shared platform foundation decisions: candidates and acceptance

This updates candidate metadata, not the [approved platform ADR](../decisions/0001-phase1.md).
No choice below has been installed, measured, selected for production,
or purchased by this document. Use disposable, synthetic inputs and
identical workloads; document exact versions, resources, retries/failures
and the approved result before introducing any service dependency.

| Decision | First comparison | Acceptance evidence to collect |
|---|---|---|
| Durable queue | BullMQ Redis, BullMQ PostgreSQL, and Python-native Procrastinate behind a thin service interface. Official changelogs document the PostgreSQL backend in [Node 6.x](https://docs.bullmq.io/changelog) and [Python 3.x](https://docs.bullmq.io/python/changelog). [Procrastinate](https://procrastinate.readthedocs.io/en/main/index.html) provides a separate PostgreSQL-native comparator. | On non-security UUID/hash jobs, verify Node enqueue to Python execution, attempts, duplicate submissions, state/cancellation and restart recovery. Record attempted/completed, committed duplicates or losses, throughput, p50/p95 enqueue-to-start and end-to-end, worker memory and connection use. Use Redis AOF/no-eviction and normal PostgreSQL durability, not speed-only defaults. Database metadata/evidence stays authoritative. |
| S3-compatible evidence storage | Start with self-hosted [SeaweedFS](https://github.com/seaweedfs/seaweedfs) and compare [Garage](https://github.com/deuxfleurs-org/garage/blob/main-v2/doc/book/reference-manual/s3-compatibility.md) only against required S3 operations. Do not assume full API compatibility or bucket versioning. | Synthetic small and multi-part objects, digest equality independent of ETag, expiration and least-privilege presigned access, tenant isolation, backup/restore, and explicitly required retention/versioning behavior. |
| Vector storage | Keep current exact search as correctness oracle, then [pgvector](https://github.com/pgvector/pgvector) exact/HNSW and [Qdrant](https://qdrant.tech/documentation/manage-data/multitenancy/) filtered HNSW. Start with pgvector because the existing metadata database is PostgreSQL; this is a recommendation, not selection. | Same normalized corpus, filters and top-k at 1k/10k/50k synthetic vectors. Report filtered recall, latency, build cost, memory/disk, changes after restart/delete, shortlist underfill, and zero out-of-tenant results. |
| Local inference and Gateway | Keep the lab's loopback contract. Compare [llama.cpp](https://github.com/ggml-org/llama.cpp/releases) with Vulkan and CPU fallback, and [ONNX Runtime](https://onnxruntime.ai/docs/execution-providers/DirectML-ExecutionProvider.html) where applicable. The [AMD Windows HIP SDK support list](https://rocm.docs.amd.com/projects/radeon-ryzen/en/latest/docs/shared/hipsdk/reference/system-requirements.html) does not establish RX580 ROCm support. | Identify the actual device in logs and measure cold/warm time-to-first-token, throughput, memory, context length limits and failure behavior with pinned weights. Gateway acceptance: explicit capability discovery, checked configurations, bounded time and tokens, provider failure classification, no silent fallback or online call in offline mode. No Windows verification until authorized. |
| Observability | One [OpenTelemetry Collector](https://opentelemetry.io/docs/security/handling-sensitive-data/) OTLP stream with metadata allowlist, [OpenInference capture controls](https://github.com/Arize-ai/openinference/blob/main/spec/configuration.md), and independent comparisons of [Phoenix](https://arize.com/docs/phoenix/) and [Tempo](https://grafana.com/docs/tempo/latest/set-up-for-tracing/instrument-send/set-up-collector/otel-collector/). | Correlate request IDs and spans without raw prompts, documents, answers, tokens, or credentials. Inspect SDK, collector and backend, then record overhead and behavior when the exporter is unavailable. Durable audit remains separate from telemetry. |

Do not introduce Redis, PostgreSQL-queue, storage, vector, or telemetry
dependencies into production solely on documentation evidence. Compare
the safe fixture first, share the result, then record the decision and
review when it changes the approved architecture or operational cost.

## Role and membership approval gate

The current application explicitly gives an owner writes and a legacy
member reads; the approved names are Owner, Admin, Analyst and Viewer.
The names alone do not specify who can read potentially sensitive
evidence, change roles or start future production runs. A conservative
mapping to review, not implemented authorization:

| Proposed role | Baseline permissions |
|---|---|
| Owner | Organization administration, membership and role changes, protected owner continuity, all in-tenant project and metadata operations |
| Admin | In-tenant project and target metadata operations; no owner promotion, transfer or removal |
| Analyst | Project and target metadata read; future work execution only through separately approved scoped capability permissions |
| Viewer | Existing read-only dashboard/project/target access; no new evidence privileges beyond an explicit reviewed rule |

Review whether Admin may invite/remove non-owners, which roles may view
or export saved evidence, and which members may read audit data.
Preserve the current deployed role semantics until this is approved.
An additive migration should map legacy members to Viewer without
automatic elevation; verify a repeat migration, reject any attempt to
leave an organization without an owner, and verify permissions using
the real restricted role and allowed/denied HTTP actions. Offline
onboarding should not assume username/email enumeration or an external
email workflow.

### First queue interoperability result

[CI run 47376497286](https://github.com/Dahyuel/Unbounds/actions/runs/47376497286)
and the [raw result](../../research/rag-security/experiments/results/raw/day12/queue-interoperability-001.json)
verified BullMQ Node 6.7.12 enqueue to Python 3.7.0 consumption on both
Redis and PostgreSQL. Each backend completed and read back 100/100
synthetic tasks, with no failed, missing, duplicate or bad-digest
receipts. Redis enqueue-to-start p50/p95 was 30/44 ms, PostgreSQL
49/82 ms in this one small run on separate disposable runners. The
observed whole-run rates include orchestration; they are not
steady-state capacity. Retry, restart, persistence durability,
cancellation, resource comparisons and Procrastinate remain unverified.
No production backend has been selected.

### Planned retry and graceful restart

[CI run 47378994209](https://github.com/Dahyuel/Unbounds/actions/runs/47378994209)
and the [raw result](../../research/rag-security/experiments/results/raw/day12/queue-recovery-001.json)
verified 12/12 jobs per backend. On both, the first worker finished its
active job on graceful shutdown, the replacement consumed all eleven
remaining jobs, and one deliberately transient failure completed on the
second attempt. Each backend returned 12 distinct matching receipts and
no final failures. This stops the worker, not Redis or PostgreSQL.
Backend-crash recovery, abrupt worker loss, cancellation, repeat runs and
a Procrastinate comparison are still open. No backend was selected.

### Bounded vector-store experiment

The [pgvector probe](../../scripts/day12-vector-probe/probe.py) compares
verified sequential exact and HNSW plans on the same generated 64-dimensional
corpus and paired queries (1k, 10k and 50k rows). It records extension/server
versions, fixture digest, filtered Recall@10, underfill, query latency and
index build/storage cost; checks tenant scoping under a restricted read role;
and checks a committed deletion after a container restart. It deliberately
reports unmeasured: peak memory, power-loss recovery, larger embedding
dimensions, representative retrieval quality, Qdrant parity, and production
performance. No production dependency or vector setting was added. See
[pgvector's documented filtering and iterative scans](https://github.com/pgvector/pgvector/blob/v0.8.7/README.md#iterative-index-scans).

[CI run 47380885835](https://github.com/Dahyuel/Unbounds/actions/runs/47380885835)
completed all three cohorts and verified that a committed deletion stayed
deleted after restart. There were no underfilled queries or wrong
tenant/audience results. At 50,000 vectors, filtered HNSW Recall@10
was 0.9792; exact p95 was 4.666 ms and HNSW p95 was 5.187 ms.
This single deterministic run used 64 dimensions and 24 paired
queries per size. See the [CI summary receipt](../../research/rag-security/experiments/results/raw/day12/vector-probe-001.json)
and the per-query Actions artifact. No candidate is selected.
