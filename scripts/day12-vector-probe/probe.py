"""Disposable pgvector experiment: synthetic vectors, never user evidence."""
import argparse
import hashlib
import json
import math
import os
import random
import time
from pathlib import Path

DIMENSIONS = 64
K = 10
SIZES = (1000, 10000, 50000)
QUERY_COUNT = 24
SELECT = """SELECT id, tenant, audience
FROM vector_probe.items
WHERE tenant = %s AND audience = %s
ORDER BY embedding <=> %s::vector LIMIT 10"""
INDEX = "vector_probe_ann"


def vector(rng):
    values = [rng.gauss(0, 1) for _ in range(DIMENSIONS)]
    norm = math.sqrt(sum(x * x for x in values))
    return "[" + ",".join(f"{x / norm:.8f}" for x in values) + "]"


def pct(samples, value):
    return round(sorted(samples)[math.ceil(len(samples) * value) - 1], 3)


def scoped(conn, tenant):
    conn.execute("SELECT set_config('vector_probe.tenant', %s, false)", (str(tenant),))


def require(ok, message):
    if not ok:
        raise RuntimeError(message)


def setup(admin):
    admin.execute("CREATE EXTENSION IF NOT EXISTS vector")
    admin.execute("CREATE SCHEMA vector_probe")
    admin.execute("CREATE ROLE vector_reader NOLOGIN NOBYPASSRLS")
    admin.execute("GRANT vector_reader TO CURRENT_USER")
    admin.execute("GRANT USAGE ON SCHEMA vector_probe TO vector_reader")
    admin.execute("""
        CREATE TABLE vector_probe.items (
            id int PRIMARY KEY, tenant int NOT NULL, audience int NOT NULL,
            embedding vector(64) NOT NULL
        )
    """)
    admin.execute("ALTER TABLE vector_probe.items ENABLE ROW LEVEL SECURITY")
    admin.execute("ALTER TABLE vector_probe.items FORCE ROW LEVEL SECURITY")
    admin.execute("""CREATE POLICY reader_tenant ON vector_probe.items FOR SELECT TO vector_reader
        USING (tenant::text = current_setting('vector_probe.tenant', true))""")
    admin.execute("GRANT SELECT ON vector_probe.items TO vector_reader")


def mode(reader, approximate):
    reader.execute("SET enable_seqscan = " + ("off" if approximate else "on"))
    reader.execute("SET enable_indexscan = " + ("on" if approximate else "off"))
    reader.execute("SET enable_indexonlyscan = off")
    reader.execute("SET enable_bitmapscan = off")
    reader.execute("SET hnsw.ef_search = 40")
    reader.execute("SET hnsw.iterative_scan = strict_order")


def measured(reader, params):
    start = time.perf_counter_ns()
    hits = reader.execute(SELECT, params).fetchall()
    ms = (time.perf_counter_ns() - start) / 1e6
    require(all(row[1:] == params[:2] for row in hits), "tenant/audience result mismatch")
    return [row[0] for row in hits], ms


def check_permissions(reader):
    require(reader.execute("SELECT count(*) FROM vector_probe.items").fetchone()[0] == 0,
            "no tenant context must expose no rows")
    require(not reader.execute(
        "SELECT has_table_privilege(current_user, 'vector_probe.items', 'INSERT,UPDATE,DELETE')"
    ).fetchone()[0], "read role unexpectedly has writes")
    scoped(reader, 1)
    require(reader.execute("SELECT count(*) FROM vector_probe.items WHERE tenant = 0").fetchone()[0] == 0,
            "cross-tenant rows visible")


def cohort(admin, reader, count):
    admin.execute(f"DROP INDEX IF EXISTS vector_probe.{INDEX}")
    admin.execute("TRUNCATE vector_probe.items")
    rng = random.Random(217732)
    digest = hashlib.sha256()
    with admin.cursor().copy(
        "COPY vector_probe.items (id, tenant, audience, embedding) FROM STDIN"
    ) as copy:
        for i in range(count):
            row = (i, i % 5, i // 5 % 4, vector(rng))
            digest.update((":".join(map(str, row)) + "\n").encode())
            copy.write_row(row)
    t = time.perf_counter()
    admin.execute(f"CREATE INDEX {INDEX} ON vector_probe.items USING hnsw (embedding vector_cosine_ops)")
    build = time.perf_counter() - t
    admin.execute("ANALYZE vector_probe.items")
    rng = random.Random(637227)
    query_rows = [(i % 5, (i // 5) % 4, vector(rng)) for i in range(QUERY_COUNT)]

    for use_index in (False, True):
        mode(reader, use_index)
        scoped(reader, query_rows[0][0])
        plan = reader.execute("EXPLAIN (COSTS OFF) " + SELECT, query_rows[0]).fetchall()
        require(any(INDEX in line for (line,) in plan) == use_index,
                f"wrong query plan for approximate={use_index}: {plan}")
        measured(reader, query_rows[0])  # one warm-up for each verified plan

    pairs = []
    for i, params in enumerate(query_rows):
        scoped(reader, params[0])
        results = {}
        for use_index in (bool(i % 2), not bool(i % 2)):
            mode(reader, use_index)
            results[use_index] = measured(reader, params)
        gold, exact_ms = results[False]
        found, indexed_ms = results[True]
        require(len(gold) == K, "exact query did not return the expected fixture size")
        pairs.append({
            "queryId": i, "filteredRecallAt10": len(set(found) & set(gold)) / K,
            "hits": len(found), "exactMs": round(exact_ms, 3), "hnswMs": round(indexed_ms, 3),
        })
    return {
        "rows": count, "fixtureSha256": digest.hexdigest(),
        "buildMs": round(build * 1000, 3),
        "indexBytes": admin.execute("SELECT pg_relation_size(%s::regclass)", (f"vector_probe.{INDEX}",)).fetchone()[0],
        "queryCount": len(pairs), "zeroTenantOrAudienceMismatches": True,
        "filteredRecallAt10": round(sum(p["filteredRecallAt10"] for p in pairs) / len(pairs), 4),
        "underfilledQueries": sum(p["hits"] < K for p in pairs),
        "latencyMs": {k: {"p50": pct([p[k] for p in pairs], .5), "p95": pct([p[k] for p in pairs], .95)}
                      for k in ("exactMs", "hnswMs")},
        "queries": pairs,
    }


def after_restart(admin, reader, path):
    report = json.loads(path.read_text())
    scoped(reader, 0)
    require(reader.execute("SELECT count(*) FROM vector_probe.items").fetchone()[0] == SIZES[-1] // 5 - 1,
            "scoped row count after restart did not preserve committed deletion")
    require(admin.execute("SELECT count(*) FROM vector_probe.items").fetchone()[0] == SIZES[-1] - 1,
            "row count after restart is wrong")
    require(reader.execute("SELECT 1 FROM vector_probe.items WHERE id = 0").fetchone() is None,
            "deleted record came back")
    mode(reader, True)
    params = (0, 0, vector(random.Random(637227)))
    found, _ = measured(reader, params)
    require(len(found) > 0 and 0 not in found, "filtered ANN after restart/deletion")
    report["containerRestartAndCommittedDeleteVerified"] = True
    path.write_text(json.dumps(report, indent=2) + "\n")


def main():
    import psycopg
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("mode", choices=["run", "verify-restart"])
    parser.add_argument("report", type=Path)
    args = parser.parse_args()
    url = os.environ["DAY12_VECTOR_TEST_DSN"]
    with psycopg.connect(url, autocommit=True) as admin, psycopg.connect(url, autocommit=True) as reader:
        admin.execute("SET statement_timeout = '180s'")
        reader.execute("SET statement_timeout = '30s'")
        if args.mode == "run":
            setup(admin)
        reader.execute("SET ROLE vector_reader")
        if args.mode == "verify-restart":
            after_restart(admin, reader, args.report)
            return
        result = {
            "pgVersion": admin.execute("SHOW server_version").fetchone()[0],
            "pgvectorVersion": admin.execute("SELECT extversion FROM pg_extension WHERE extname = 'vector'").fetchone()[0],
            "dimensions": DIMENSIONS, "k": K, "distance": "cosine",
            "hnsw": {"efSearch": 40, "iterativeScan": "strict_order"},
            "scope": "synthetic disposable database; not application performance",
            "containerRestartAndCommittedDeleteVerified": False,
            "cohorts": [cohort(admin, reader, n) for n in SIZES],
        }
        reader.execute("RESET vector_probe.tenant")
        check_permissions(reader)
        require(admin.execute("DELETE FROM vector_probe.items WHERE id = 0").rowcount == 1,
                "expected one committed delete")
        args.report.write_text(json.dumps(result, indent=2) + "\n")


if __name__ == "__main__":
    main()
