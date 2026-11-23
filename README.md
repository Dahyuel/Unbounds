# Unbounds

University graduation project for enterprise AI security. Ahmed and Karim coordinate RAG Assessment, Hagras and Mostafa coordinate Safe Harbor, and Gohary coordinates MCP research. The entire team contributes to shared code and supervisor demonstrations.

The original Vite landing lives in apps/landing. apps/dashboard is the Next.js platform. apps/platform-api is the Nest/Better Auth application. PostgreSQL stores platform data. Landing early access retains its own SQLite database.

## Local setup

Use Node 26 and pnpm 11.25.0, plus Docker with Compose. Run from the repository root.

1. Run `pnpm install --frozen-lockfile`.
2. Copy .env.example to .env using `Copy-Item .env.example .env` in PowerShell or `cp .env.example .env` in POSIX. Fill each blank with locally generated secrets. Use URL-safe passwords or percent-encode them in connection URLs. Set DATABASE_URL to the unbounds_app role and MIGRATION_DATABASE_URL to unbounds_migrator. Both use database unbounds and the configured localhost PostgreSQL port. Use a separate random Better Auth secret of at least 32 characters.
3. Run `docker compose -p unbounds-p1-local --env-file .env -f deploy/compose/compose.yaml up -d --wait`.
4. Run `pnpm migrate`, then `pnpm dev`. Landing is on port 3001, dashboard on 3002 and API on 3003. Stop an old landing instance if port 3001 is already occupied.
5. Sign up, create an organization, then create a project and register a target from the dashboard. Use the user menu to log out.

The portal origin is DASHBOARD_URL. Use the exact same hostname and port in the browser. VITE_DASHBOARD_URL controls public landing links and is set at build time. PLATFORM_API_URL is server-side and selects the dashboard's private upstream. Run the gateway over HTTPS in production and restrict API/database access. Migration credentials belong in migration jobs only.

Run `pnpm lint` and `pnpm build` for workspace checks. Run `pnpm test` with UNBOUNDS_TEST_ORIGIN set to the dashboard origin of a disposable local stack. The test writes throwaway users and organizations.

See [AGENTS](AGENTS.md), [contribution guide](CONTRIBUTING.md), [security guide](SECURITY.md), [architecture](docs/architecture/system.md) and [decisions](docs/decisions/0001-phase1.md).



The dashboard browser suite runs with `pnpm exec playwright test` after `pnpm exec playwright install chromium`. Set PLAYWRIGHT_CHANNEL=chrome to use an installed Chrome. Use only a disposable platform database. Email verification and password reset are deferred by request.

See [migration inventory](docs/development/migration-inventory.md) for the original landing setup and checkpoint procedure.
