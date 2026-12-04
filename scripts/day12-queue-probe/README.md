# Bounded BullMQ cross-language probe

This is an isolated Day 1 research probe, not a production queue integration or a queue-backend selection. It compares two backends using one Node.js BullMQ producer and one Python BullMQ worker: Redis and BullMQ's PostgreSQL backend. Each invocation submits only synthetic numbered jobs carrying a random UUID and SHA-256 integrity digest. No RAG documents, user data, attack content, or security assessment payloads are accepted.

The GitHub Actions workflow provisions ephemeral Redis (AOF enabled, `noeviction`) and PostgreSQL service containers and runs each backend independently. `workflow_dispatch` defaults to 100 jobs and accepts 1–1000. Jobs have one attempt; the run has a 10-minute job timeout, 60-second worker-readiness limit, and 120-second completion deadline. It checks queue completion/readback, unique IDs, one worker receipt per submitted UUID, and digest equality. It reports enqueue duration, elapsed time, approximate throughput, and enqueue-to-start p50/p95 from BullMQ timestamps. It does not claim crash/restart recovery, retry/cancel semantics, or production capacity.

## Reproduce in the workflow

Run **Actions → Day 1 queue interoperability probe → Run workflow**, optionally choosing 1–1000 jobs. It requires no repository secrets, external account, paid resource, or persistent cloud storage. The CI containers are disposable. No queue dependencies are added to the application.

## Pinned compatibility basis

- Node.js `22.14.0`; BullMQ `6.7.12`; `pg` `8.23.1`.
- Python `3.12 (actual patch version reported by the runner)`; `bullmq[postgres]` `3.7.0`.
- Redis service image `redis:7.4.2-alpine`; PostgreSQL service image `postgres:16.6`.

The BullMQ Python documentation states Python 3.10+ and Redis 6.2+ or PostgreSQL 13+, and explicitly documents Node producer → Python worker interoperability. It documents the Python PostgreSQL setting as `backend: "postgres"`; the Node PostgreSQL guide documents the `createPostgresBackend` factory and PostgreSQL 13+ requirement. Sources: [Python introduction](https://docs.bullmq.io/python/introduction), [PostgreSQL backend](https://docs.bullmq.io/guide/postgresql), [Node changelog](https://docs.bullmq.io/changelog), [Python changelog](https://docs.bullmq.io/python/changelog). These are compatibility claims only; runtime acceptance must come from the actual workflow run.

The probe intentionally keeps raw queue records in disposable services until the job ends, then the services disappear. A future decision requires broader matched benchmarks including restart recovery, duplicate submission, retry/cancellation, resource measurements, and an explicit architecture review. Results from this smoke test alone must not select the production queue.
