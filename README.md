# Unbounds

University graduation project for enterprise AI security. Ahmed and Karim coordinate RAG Assessment, Hagras and Mostafa coordinate Safe Harbor, and Gohary coordinates MCP research. The entire team contributes to shared code and supervisor demonstrations.

The original Vite landing lives in apps/landing. apps/dashboard is the Next.js platform. apps/platform-api is the Nest/Better Auth application. PostgreSQL stores platform data. Landing early access retains its own SQLite database.

## Local setup

Use Node 26 and pnpm 11.25.0, plus Docker with Compose. Run from the repository root.

1. Run `pnpm install --frozen-lockfile`.
2. Copy .env.example to .env using `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` in POSIX. Fill each blank with locally generated secrets. Use URL-safe passwords or percent-encode them in connection URLs. Set DATABASE_URL to the unbounds_app role and MIGRATION_DATABASE_URL to unbounds_migrator. Both use database unbounds and the configured localhost PostgreSQL port. Use a separate random Better Auth secret of at least 32 characters.
   Generate `RAG_ENGINE_TOKEN` with `python -c "import secrets; print(secrets.token_urlsafe(48))"` and put the same value in the root `.env` and `apps/rag-engine/.env`. Copy `apps/rag-engine/.env.example` to `apps/rag-engine/.env` if needed, then fill `OPENROUTER_API_KEY` there. `OPENROUTER_MODEL` defaults to `openai/gpt-6-luna`.
3. Run `docker compose -p unbounds-p1-local --env-file .env -f deploy/compose/compose.yaml up -d --build --wait`.
4. Run `pnpm migrate`, then `pnpm dev`. Landing is on port 3001, dashboard on 3002, API on 3003, and the private RAG engine is exposed on loopback port 8000. Stop an old landing instance if port 3001 is already occupied.
5. Sign up, create an organization, then create a project and register a target from the dashboard. Use the user menu to log out.

### Offline demo start and stop (Windows)

Before going offline, prepare the repository once while internet is available: install dependencies (`pnpm install --frozen-lockfile`) and build/cache the Compose services with `docker compose -p unbounds-p1-local --env-file .env -f deploy/compose/compose.yaml up -d --build --wait`. Keep the repo's `.env`, `apps/rag-engine/.env`, Docker images, and local dependencies on this computer. Then these PowerShell scripts work without pulling or building images:

```powershell
Set-ExecutionPolicy -Scope Process Bypass
.\scripts\start-demo.ps1
# Demo: http://localhost:3002/login
.\scripts\stop-demo.ps1
```

The start script applies migrations and starts PostgreSQL, the RAG engine, landing page, dashboard, and API. Its logs and launcher PID are stored in the ignored `.data` directory. Stop preserves the PostgreSQL volume and only stops this project's containers and the web/API process tree started by the script. The app itself runs offline, but a live OpenRouter assessment still needs internet; use a saved assessment in the dashboard for an internet-free meeting demo.

The portal origin is DASHBOARD_URL. Use the exact same hostname and port in the browser. VITE_DASHBOARD_URL controls public landing links and is set at build time. PLATFORM_API_URL is server-side and selects the dashboard's private upstream. Run the gateway over HTTPS in production and restrict API/database access. Migration credentials belong in migration jobs only.

Run `pnpm lint` and `pnpm build` for workspace checks. Run `pnpm test` with UNBOUNDS_TEST_ORIGIN set to the dashboard origin of a disposable local stack. The test writes throwaway users and organizations.
For RAG engine offline unit checks, use Python 3.12, install `python -m pip install -r apps/rag-engine/requirements.txt`, then run `pnpm test:rag`. The assessment saves metadata, case results, and retrieval evidence in tenant-scoped PostgreSQL tables. The worker runs in-process with a bounded queue; a worker restart does not resume queued jobs automatically. Run state remains persisted and can be reviewed or retried by starting a new assessment. The POC sends no calls to registered target URLs; only the fixed local fictional-university fixture is enabled.

See [AGENTS](AGENTS.md), [contribution guide](CONTRIBUTING.md), [security guide](SECURITY.md), [architecture](docs/architecture/system.md) and [decisions](docs/decisions/0001-phase1.md).

For a Linux Codex Cloud checkout, see [the cloud handover](docs/research/cloud-handover.md) and run `bash scripts/setup-codex-cloud.sh`. This installs the locked Node workspace without downloading model weights, research datasets, or container images. Add `--research` only when the task needs Python RAG services.



The dashboard browser suite runs with `pnpm exec playwright test` after `pnpm exec playwright install chromium`. Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome. Use only a disposable platform database. Email verification and password reset are deferred by request.

See [migration inventory](docs/development/migration-inventory.md) for the original landing setup and checkpoint procedure.
