-- Better Auth provisions this credential table before the numbered SQL migrations.
-- Keep the grant exclusive to the existing platform runtime principal.
grant select, insert, update, delete on table public."twoFactor" to unbounds_app;
