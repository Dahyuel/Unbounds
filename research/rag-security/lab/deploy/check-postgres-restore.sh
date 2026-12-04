#!/usr/bin/env bash
# Disposable GitHub Actions Compose only. This copies only synthetic data.
set -euo pipefail
[[ ${CI:-} == true && ${GITHUB_ACTIONS:-} == true ]] || {
  echo "Refusing to run outside disposable GitHub Actions." >&2
  exit 2
}
: "${RUNNER_TEMP:?Missing temporary directory}"
compose=(docker compose -f research/rag-security/lab/deploy/compose.yml)
db_id="$("${compose[@]}" ps -q db)"
[[ -n "$db_id" ]]
[[ "$(docker inspect --format '{{index .Config.Labels "com.docker.compose.project"}}' "$db_id")" == unbounds-rag-lab ]]
archive="$(mktemp "$RUNNER_TEMP/rag-lab-restore.XXXXXX")"
restore_db=rag_lab_restore_ci
created=false
cleanup() {
  if "$created"; then
    "${compose[@]}" exec -T db dropdb -U rag_lab_admin "$restore_db" || true
  fi
  rm -f "$archive"
}
trap cleanup EXIT
admin() { "${compose[@]}" exec -T db "$@"; }
admin pg_dump -U rag_lab_admin --format=custom --schema=rag_lab rag_lab > "$archive"
[[ -s "$archive" ]]
admin createdb -U rag_lab_admin "$restore_db"
created=true
admin pg_restore -U rag_lab_admin --exit-on-error --single-transaction --dbname="$restore_db" < "$archive"

fingerprint() {
  admin psql -X -qAt -v ON_ERROR_STOP=1 -U rag_lab_admin -d "$1" <<'SQL'
select count(*) || '|' || md5(coalesce(string_agg(payload::text, '|' order by tenant,id), ''))
from rag_lab.experiments;
select count(*) || '|' || md5(coalesce(string_agg(payload::text, '|' order by tenant,id,version), ''))
from rag_lab.document_versions;
SQL
}
before="$(fingerprint rag_lab)"
after="$(fingerprint "$restore_db")"
[[ "$before" == "$after" && "$after" =~ ^[1-9][0-9]*[\|] ]]
restored="$("${compose[@]}" exec -T db sh -c '
  export PGPASSWORD="$RAG_LAB_DB_RUNTIME_PASSWORD"
  exec psql -h 127.0.0.1 -X -qAt -v ON_ERROR_STOP=1 -U rag_lab_runtime -d "$1" -v tenant="$2"
' sh "$restore_db" "${RAG_LAB_TENANT:?Set the disposable tenant}" <<'SQL'
select count(*) from rag_lab.experiments;
begin;
select set_config('unbounds.tenant_id', :'tenant', true) as current_tenant \gset
select count(*) from rag_lab.experiments;
rollback;
SQL
)"
mapfile -t counts <<< "$restored"
[[ "${#counts[@]}" == 2 && "${counts[0]}" == 0 && "${counts[1]}" =~ ^[1-9][0-9]*$ ]]
echo 'Verified logical restore: synthetic revisions and experiment records match; tenant RLS still blocks unscoped reads.'
