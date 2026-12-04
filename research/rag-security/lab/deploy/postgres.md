# Optional PostgreSQL lab storage

This is an optional adapter for synthetic research-lab data. The default app
continues to use SQLite unless you explicitly select this adapter with `RAG_LAB_STORAGE=postgres`.
It is not a production deployment recipe and must not be pointed at production
data. Never put credentials in SQL, Git, notebooks, or logs.

## Provisioning and least privilege

Create a dedicated, empty research database through an administrator-approved
cloud service or private PostgreSQL installation. Do not expose it publicly.
Restrict inbound connections to the application network and require TLS where
traffic traverses a network. Apply `postgres-schema.sql` as a database
administrator. It creates a separate no-login schema owner and a runtime login
with `NOSUPERUSER`, `NOBYPASSRLS`, no database/role creation rights, and only
the required table grants. Store the runtime password in a secret manager and
provision it out of band. The runtime login must not own any table.

The policy uses transaction-local `unbounds.tenant_id`; the adapter sets this
using bound `set_config(..., true)` calls. Every query also explicitly filters
on tenant. Missing tenant context yields no RLS-visible rows. Both RLS and
`FORCE ROW LEVEL SECURITY` are enabled on all tables. PostgreSQL superusers and
roles with `BYPASSRLS` can bypass RLS, so never run the application as either.

## Configure and test

Install the optional driver in the API's existing virtual environment:

```bash
python -m pip install -r research/rag-security/lab/api/requirements-postgres.txt
```

Set `RAG_LAB_POSTGRES_DSN` using your deployment's secret mechanism. The DSN
must identify the restricted `rag_lab_runtime` user, not the provisioning
administrator. Set `RAG_LAB_STORAGE=postgres` to opt in. Importing `postgres_store.py` does not connect to the network. Contract and isolation integration tests must be run against a
disposable PostgreSQL instance before enabling this adapter. The branch-scoped workflow runs the disposable `check_postgres_integration.py` check. A pending workflow is not evidence of PostgreSQL integration.

## Synthetic logical restore verification

The branch-scoped cloud test uses a throwaway Compose stack; after
running and saving a browser experiment, it starts
`check-postgres-restore.sh` in the GitHub runner. The test takes a logical
dump of the dedicated lab schema, restores it into a fresh database in
the same disposable PostgreSQL cluster, compares saved experiment and
revision records, and verifies that the restored restricted login sees
nothing without transaction-local tenant context. It removes the dump
and restored database on exit. It intentionally does not export cloud
storage, production data, or PostgreSQL cluster-global roles and does
not qualify independent disaster recovery. Never use the CI helper
against durable workspaces.
