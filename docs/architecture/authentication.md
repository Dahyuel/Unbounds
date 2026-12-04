# Authentication

The Next dashboard origin rewrites /api to the private Nest server. Better Auth handles email/password registration, password hashing, session creation and invalidation. Session cookies are HTTP-only and become Secure in production. The database remains authoritative and sessions expire after 24 hours of inactivity under the current renewal settings. The protected route validates the cookie with the API before rendering. Platform writes additionally require the configured dashboard Origin. Navigation after authentication uses a fixed internal path. Rate limits are process-local. Production reverse proxies must preserve the origin and enforce HTTPS. Email verification, reset and enterprise federation are deferred.

New accounts begin without organization membership. Creating an organization atomically grants the creator the owner role. There is no public organization join or invite flow.


## Local second-factor enrollment

The Day 1–2 continuation adds Better Auth's local TOTP factor. It
requires password-confirmed enrollment and a valid authenticator code
before enabling the account setting. Enrollment can use a manual key
without email, SMS or an external QR service. Recovery codes are for a
lost second factor, not a forgotten password; save them securely when
shown. They are encrypted in database storage and consumed on use.
There is no self-service password reset in this release. Password is
still required for sign-in, apart from the existing authenticated
session. The dashboard does not remember devices as a second-factor
substitute. A mostly-offline deployment must keep its clocks accurate
for time-based codes.

Apply migrations using the dedicated database migration account before
starting the updated API. Better Auth provisions the authentication
schema; numbered migration 004 grants only the required data operations
on the new credential table to the platform runtime identity. Use the
[standing contributor rules](../../AGENTS.md) for separate runtime
credentials. Never copy TOTP enrollment keys or recovery codes into
test output, audit logs, or Git.

The `tests/integration/platform-mfa.mjs` acceptance test needs a
disposable loopback platform stack. A unit test or build is not
verification of valid enrollment and one-use recovery.
