-- Run as a database administrator in a NEW, dedicated research-lab database.
-- Do not point this at production data. Runtime credentials are provisioned
-- out-of-band and must never be a superuser, table owner, or BYPASSRLS role.
BEGIN;

CREATE ROLE rag_lab_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
CREATE ROLE rag_lab_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOBYPASSRLS;
CREATE SCHEMA rag_lab AUTHORIZATION rag_lab_owner;
REVOKE ALL ON SCHEMA rag_lab FROM PUBLIC;
GRANT USAGE ON SCHEMA rag_lab TO rag_lab_runtime;

SET ROLE rag_lab_owner;
CREATE TABLE rag_lab.documents (
    tenant text NOT NULL,
    id text NOT NULL,
    payload jsonb NOT NULL,
    PRIMARY KEY (tenant, id)
);
CREATE TABLE rag_lab.document_versions (
    tenant text NOT NULL,
    id text NOT NULL,
    version integer NOT NULL CHECK (version > 0),
    created_at timestamptz NOT NULL,
    sha256 text NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    payload jsonb NOT NULL,
    PRIMARY KEY (tenant, id, version)
);
CREATE TABLE rag_lab.experiments (
    tenant text NOT NULL,
    id text NOT NULL,
    created_at timestamptz NOT NULL,
    payload jsonb NOT NULL,
    PRIMARY KEY (tenant, id)
);
CREATE INDEX experiments_history ON rag_lab.experiments (tenant, created_at DESC, id DESC);

ALTER TABLE rag_lab.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_lab.documents FORCE ROW LEVEL SECURITY;
ALTER TABLE rag_lab.document_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_lab.document_versions FORCE ROW LEVEL SECURITY;
ALTER TABLE rag_lab.experiments ENABLE ROW LEVEL SECURITY;
ALTER TABLE rag_lab.experiments FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_documents ON rag_lab.documents
    USING (tenant = current_setting('unbounds.tenant_id', true))
    WITH CHECK (tenant = current_setting('unbounds.tenant_id', true));
CREATE POLICY tenant_document_versions ON rag_lab.document_versions
    USING (tenant = current_setting('unbounds.tenant_id', true))
    WITH CHECK (tenant = current_setting('unbounds.tenant_id', true));
CREATE POLICY tenant_experiments ON rag_lab.experiments
    USING (tenant = current_setting('unbounds.tenant_id', true))
    WITH CHECK (tenant = current_setting('unbounds.tenant_id', true));

GRANT SELECT, INSERT, UPDATE, DELETE ON rag_lab.documents TO rag_lab_runtime;
GRANT SELECT, INSERT ON rag_lab.document_versions TO rag_lab_runtime;
GRANT SELECT, INSERT ON rag_lab.experiments TO rag_lab_runtime;
RESET ROLE;
COMMIT;

-- Securely set a unique password out-of-band (for example via your secret
-- manager); do not put credentials in this SQL file or source control.
-- Restrict network access to the app's private network and require TLS when
-- connecting across a network. This schema contains synthetic lab records only.
