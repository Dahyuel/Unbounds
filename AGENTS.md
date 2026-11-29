# Unbounds contributor guide

## A. Project identity
Unbounds is a university graduation project for teams operating enterprise AI applications. RAG Security Assessment will evaluate retrieval and answer handling. Safe Harbor will protect prompts and enforce policies. MCP is an independent research workstream.

## B. Team and responsibilities
Ahmed and Karim coordinate RAG Security Assessment. Hagras and Mostafa coordinate Safe Harbor. Gohary coordinates MCP research. Everyone owns shared integration and review work. These assignments coordinate work and impose no access restrictions. Prepare a working demo and open decisions for supervisor reviews roughly every two weeks.

## C. Architecture
The public landing hosts public content and early access. The Next dashboard owns the signed-in experience. Nest serves API v1 and Better Auth endpoints through the dashboard origin. A session establishes user identity. Membership authorizes a request in a particular organization. Projects group target metadata. The registry describes planned modules without claiming runtime availability.

```mermaid
flowchart LR
  Landing --> Dashboard
  Dashboard --> API[Nest platform API and Better Auth]
  API --> DB[(PostgreSQL)]
  API --> Contracts[Module contracts and registry]
  Contracts -. future .-> RAG[RAG Assessment]
  Contracts -. future .-> Safe[Safe Harbor]
```

## D. Repository map
- apps/landing contains the original Vite pages, assets and SQLite early access service.
- apps/dashboard/src/app holds routes, components holds UI primitives, features holds screens, and lib holds API helpers.
- apps/platform-api/src contains HTTP routes, identity, environment validation and database migrations.
- packages/shared-contracts holds runtime schemas and versioned module types.
- modules holds the integration homes for each implementation team.
- research/mcp holds exploration notes. deploy/compose provisions local dependencies.
- tests/integration exercises user journeys against disposable dependencies. docs holds architecture and decisions. .github holds review and CI configuration.

## E. Technology stack
Implemented foundations use pnpm, TypeScript, Vite/React, Next App Router, Tailwind, Nest, Better Auth, PostgreSQL, pg and Zod. Landing retains Express and SQLite. Future work includes independent module packaging and validated offline installation. OIDC/SSO providers, workload infrastructure and the MCP role remain under evaluation.

## F. Module boundaries
RAG and Safe Harbor internals belong in their respective modules. Shared authentication, tenancy, audit and registration belong in platform. Interact through documented contracts and avoid importing another module's private implementation. MCP research carries no runtime dependency.

## G. Coding conventions
Use strict TypeScript for new code, PascalCase for components and descriptive camelCase for functions. Keep changes in the owning app. Validate external inputs at endpoints using the shared schemas. Return appropriate HTTP status codes and avoid leaking internals. Use expressive error messages in UI, keyboard controls and visible focus. Reuse UI primitives, version APIs and use additive, reviewable migrations. Avoid editing a migration once it has shipped.

## H. Security rules
Keep credentials, database files and secret env files out of Git. Validate sessions and permissions on the backend. Tenant queries must verify membership and use transaction-scoped context. Runtime credentials must never bypass RLS. Never log credentials, private target data or session tokens. Target registration is metadata only. Do not fetch target URLs, silently call hosted services in private installations, claim inactive controls are active, or generate fabricated findings.

## I. Git collaboration
Use one shared repository with PRs and required checks on main. Examples include feature/platform-auth, feature/rag-orchestrator, feature/safe-harbor-core and research/mcp-integration. Use focused branches, descriptive commits and peer review. Any qualified teammate may review. Coordinate contracts, resolve conflicts with the authors and avoid rewriting shared history or force-pushing shared branches. Discuss removal of another teammate's work before doing it.

## J. AI coding agent rules
Codex, Claude Code, Antigravity and other agents must read this file, inspect relevant code, confirm status and branch, and stay in scope. Preserve visual design and user edits. Work in small, reviewable changes. Update appropriate tests, run relevant checks and report actual outcomes and remaining gaps. Never bypass security, expose secrets, overwrite concurrent work or silently modify production infrastructure. Use independent worktrees or clones for concurrent work.

## K. Shared contract changes
For API schemas, types, SQL migrations, auth, module or deployment interfaces, identify all callers, agree on compatibility, update documentation and tests, notify affected teammates and version breaking changes. Use expand/contract migrations for live data.

## L. Testing expectations
Unit tests cover local logic. Integration tests cover real auth, authorization and cross-tenant isolation with a disposable PostgreSQL database. Add contract compatibility checks when interfaces change. Frontend changes should cover responsive layouts and keyboard paths. End-to-end tests should exercise the actual browser journey when the change affects it. Report skipped checks.

## M. Deployment principles
Cloud SaaS, full on-premises and module-only on-premises are target profiles. Offline systems need a preloaded image/dependency bundle and local identity and assets. Favor container packaging and no mandatory cloud service. Phase 1 provides local PostgreSQL Compose configuration. Production profiles require separate validation.

## N. Documentation
Keep README, env settings and migrations reproducible. Record technical decisions and changes in GitHub. Keep Notion for project coordination. Mark planned or incomplete capabilities explicitly.

## O. Definition of done
Behavior works and is reviewable, relevant checks pass, documentation is current, prior functionality and user work are preserved, no credentials are exposed, and known limitations are disclosed.

## P. Current phase
Phase 1 is the monorepo, landing migration, dashboard, authentication and shared API. Future phases cover RAG engine development, Safe Harbor integration, MCP decisions, validated deployment profiles and evaluation benchmarking.

## Q. Cloud collaboration workflow
Use ChatGPT conversations for research, technical education, architecture discussion, planning and decisions. Use Codex Cloud for approved implementation, tests, debugging and repository research. Use separate Codex tasks for independent review, Colab or Kaggle for model experiments, and GitHub as the shared source of truth. Use local Codex when local hardware, offline inference or local application testing is needed. Do not assume cloud GPU access, unrestricted internet, or authenticated browser sessions.

Ahmed is the technical lead. Do not select a final model or change approved architecture without his decision. Keep downloads in cloud runtimes when practical, never commit credentials, and do not merge pull requests without explicit approval. Preserve the 3.5 GB daily project-transfer cap for local network use; request approval before any single local download above 500 MB. Keep Safe Harbor internals and teammate-owned modules within their established boundaries.

