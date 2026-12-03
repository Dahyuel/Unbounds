# Standalone lab deployment

This stack runs only the Custom Python synthetic research lab, the Next.js
research dashboard and a dedicated PostgreSQL database. It does not start the
production assessment engine or Safe Harbor. No model server or weights are
needed. Use a Docker-capable cloud environment or an appropriate offline host;
Dot Cloud did not have Docker. Docker Compose v2 is required.

From the repository root, generate the disposable credentials in the shell
that will run Compose. Use secure secret injection for durable environments;
do not put credentials in Git or reuse a production password.

```bash
export RAG_LAB_TOKEN="$(openssl rand -hex 32)"
export RAG_LAB_DB_ADMIN_PASSWORD="$(openssl rand -hex 24)"
export RAG_LAB_DB_RUNTIME_PASSWORD="$(openssl rand -hex 24)"
docker compose -f research/rag-security/lab/deploy/compose.yml up --build --wait
```

Open `http://127.0.0.1:3004` in a browser on the Docker host (or the same private
workspace); enter the workspace token you generated from the same shell.
Add the synthetic examples and save an experiment. Only the dashboard is
published, on the host loopback address. API and DB are container-network
services. Treat this as a single-host, synthetic lab, not a public deployment.
The API connects with the restricted runtime role, not the database admin.

Use `docker compose -f research/rag-security/lab/deploy/compose.yml down` to
stop while preserving the database volume. Bring it back with the same DB
passwords. Database bootstrap runs only for a new volume; changing environment
values does not rotate an existing database password. Apply password changes
through PostgreSQL and your secret store. Intentionally destroying a disposable
test database requires `down --volumes`.

A first build needs access to container registries and Python/npm registries.
Keeping images and locks is not proof of air-gapped installation or a backup.
For a bundle containing only the prebuilt images and runtime Compose manifest, see [offline launch](offline.md).
