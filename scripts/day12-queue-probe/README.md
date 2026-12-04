# Bounded BullMQ cross-language probe

This is an isolated Day 1 research probe, not a production queue integration or a queue-backend selection. It compares two backends using one Node.js BullMQ producer and one Python BullMQ worker: Redis and BullMQ's PostgreSQL backend. Each invocation submits only synthetic numbered jobs carrying a random UUID and SHA-256 integrity digest. No RAG documents, user data, attack content, or security assessment payloads are accepted.

The GitHub Actions workflow provisions ephemeral Redis (AOF enabled, `noeviction`) and PostgreSQL service containers and runs each backend independently. `workflow_dispatch` defaults to 100 jobs and accepts 1–1000. The baseline checks queue completion/readback, unique IDs, one worker receipt per submitted UUID, and digest equality. In the same disposable backend, a second 12-job synthetic check deterministically fails one job once, then verifies a second attempt succeeds; it gracefully stops a Python worker while the first job is active, confirms the other jobs remain pending in the backend, starts a replacement worker, and checks final counts, unique completed IDs, receipts, and digests. The workflow has a 10-minute job watchdog, baseline 60-second readiness and 120-second completion bounds, recovery 30-second readiness, 30-second first-job readiness, 10-second graceful-stop bounds, and 90-second recovery completion bound. The recovery report contains only counts and integrity checks, not payloads. Both results are ephemeral CI artifacts; this remains a small compatibility/recovery probe, not a production capacity benchmark or backend selection.

## Reproduce in the workflow

Run **Actions → Day 1 queue interoperability probe → Run workflow**, optionally choosing 1–1000 baseline jobs. The 12-job recovery probe runs automatically per backend. It requires no repository secrets, external account, paid resource, or persistent cloud storage. The CI containers are disposable. No queue dependencies are added to the application.

## Pinned compatibility basis

- Node.js `22.14.0`; BullMQ `6.7.12`; `pg` `8.23.1`.
- Python `3.12 (actual patch version reported by the runner)`; `bullmq[postgres]` `3.7.0`.
- Redis service image `redis:7.4.2-alpine`; PostgreSQL service image `postgres:16.6`.

The BullMQ Python documentation states Python 3.10+ and Redis 6.2+ or PostgreSQL 13+, and explicitly documents Node producer → Python worker interoperability. It documents the Python PostgreSQL setting as `backend: "postgres"`; the Node PostgreSQL guide documents the `createPostgresBackend` factory and PostgreSQL 13+ requirement. Sources: [Python introduction](https://docs.bullmq.io/python/introduction), [PostgreSQL backend](https://docs.bullmq.io/guide/postgresql), [Node changelog](https://docs.bullmq.io/changelog), [Python changelog](https://docs.bullmq.io/python/changelog). These are compatibility claims only; runtime acceptance must come from the actual workflow run.

The probe intentionally keeps raw queue records in disposable services until the job ends, then the services disappear. The recovery scenario only tests a controlled graceful Python worker shutdown with one active synthetic job and pending jobs, plus a planned retry; it does not test abrupt process loss, host/database failure, duplicate submission, cancellation, power loss, backup/restore, long-term durability, resource consumption, or production capacity. Results from this bounded smoke test alone must not select the production queue.
