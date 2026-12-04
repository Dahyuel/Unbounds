import { readFile } from 'node:fs/promises';
import pg from 'pg';
import { getMigrations } from 'better-auth/db/migration';
import { auth, db } from '../auth.js';

const admin = new pg.Pool({ connectionString: process.env.MIGRATION_DATABASE_URL });
if (!process.env.MIGRATION_DATABASE_URL) throw new Error('MIGRATION_DATABASE_URL is required');
const client = await admin.connect();
try {
  await client.query("select pg_advisory_lock(896237)");
  const migration = await getMigrations({ ...auth.options, database: admin });
  await migration.runMigrations();
  await client.query('begin');
  await client.query('create table if not exists platform_migrations (version integer primary key)');
  const migrations = ['001-platform.sql', '002-auth-audit.sql', '003-rag-assessment.sql', '004-auth-two-factor-grants.sql', '005-organization-roles.sql'];
  for (const [index, filename] of migrations.entries()) {
    const version = index + 1;
    if ((await client.query('select 1 from platform_migrations where version=$1', [version])).rowCount) continue;
    await client.query(await readFile(new URL(filename, import.meta.url), 'utf8'));
    await client.query('insert into platform_migrations values ($1)', [version]);
  }
  await client.query('commit');
} catch (error) {
  await client.query('rollback');
  throw error;
} finally {
  await client.query('select pg_advisory_unlock(896237)');
  client.release();
  await admin.end();
  await db.end();
}


