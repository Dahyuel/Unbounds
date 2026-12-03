# Offline launch (model-free lab)

The export includes the lab Docker images, PostgreSQL bootstrap, deployment
configuration and file hashes. The dashboard and Docker daemon must already
be installed/available where you run it; the archive does not install Docker.
Build and validate on a networked machine of the same CPU platform first.
There are no inference models or reusable credentials in this archive.

On the build host, recreate the approved normal lab stack first, then run
`bash research/rag-security/lab/deploy/export-offline-bundle.sh <new-directory>`
with its Compose environment still set. Keep the archive outside version
control on a storage location you control. Compare the intended hashes out
of band when appropriate: SHA-256 detects changes, not an untrusted publisher.

On the offline Docker host, from the bundle directory:

```bash
sha256sum --check SHA256SUMS
docker image load --input images.tar.gz
export RAG_LAB_TOKEN="$(openssl rand -hex 32)"
export RAG_LAB_DB_ADMIN_PASSWORD="$(openssl rand -hex 24)"
export RAG_LAB_DB_RUNTIME_PASSWORD="$(openssl rand -hex 24)"
docker compose -f compose.yml up --no-build --pull never --wait
```

Open the local dashboard at `http://127.0.0.1:3004`. Enter the generated
workspace token, seed synthetic records, and execute and save a BM25 run.
When finished, `docker compose -f compose.yml down` stops without deleting
the evidence volume. Store the database credentials securely for restart.
Never use this archive with production data. No model-backed or cross-CPU
offline workload is claimed by this script.
