# Database and tenancy

The migration role owns schema changes. The application role is NOSUPERUSER and NOBYPASSRLS. Better Auth manages user, session, account and verification tables. Application migrations add organizations, memberships, projects, RAG targets, registry definitions, organization module settings and audit tables. Session lifecycle triggers record user identifiers and event types without saving credentials or tokens. The authentication audit table is restricted to operators.

For tenant resources the API verifies session identity, checks membership and owner privileges where required, and sets the organization ID on the transaction. RLS is forced for projects, targets, organization modules and tenant audit events. The composite target foreign key enforces matching project and organization IDs. Organization listing joins on the authenticated user ID. The application role is still trusted to set validated transaction context. Never expose it directly to clients.

