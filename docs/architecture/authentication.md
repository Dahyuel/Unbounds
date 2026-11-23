# Authentication

The Next dashboard origin rewrites /api to the private Nest server. Better Auth handles email/password registration, password hashing, session creation and invalidation. Session cookies are HTTP-only and become Secure in production. The database remains authoritative and sessions expire after 24 hours of inactivity under the current renewal settings. The protected route validates the cookie with the API before rendering. Platform writes additionally require the configured dashboard Origin. Navigation after authentication uses a fixed internal path. Rate limits are process-local. Production reverse proxies must preserve the origin and enforce HTTPS. Email verification, reset and enterprise federation are deferred.

New accounts begin without organization membership. Creating an organization atomically grants the creator the owner role. There is no public organization join or invite flow.

