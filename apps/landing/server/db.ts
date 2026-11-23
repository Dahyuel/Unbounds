import { DatabaseSync } from 'node:sqlite';
import fs from 'fs';
import path from 'path';

export interface EarlyAccessRecord {
  id: number;
  fullName: string;
  email: string;
  phone: string;
  createdAt: string;
}

export class DuplicateEmailError extends Error {
  constructor() {
    super('This email address is already registered for Unbounds early access.');
    this.name = 'DuplicateEmailError';
  }
}

function resolveDatabasePath(): string {
  const configured = process.env.DATABASE_PATH?.trim();
  const baseDir = process.cwd();
  const targetPath = configured
    ? path.resolve(baseDir, configured)
    : path.resolve(import.meta.dirname, '../../../.data/unbounds.db');

  fs.mkdirSync(path.dirname(targetPath), { recursive: true });
  return targetPath;
}

let dbInstance: DatabaseSync | null = null;

export function getDb(): DatabaseSync {
  if (dbInstance) {
    return dbInstance;
  }

  const dbPath = resolveDatabasePath();
  const db = new DatabaseSync(dbPath);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA foreign_keys = ON');

  db.exec(`
    CREATE TABLE IF NOT EXISTS early_access_registrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      full_name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE COLLATE NOCASE,
      phone_e164 TEXT NOT NULL,
      ip_hash TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
    CREATE INDEX IF NOT EXISTS idx_early_access_created_at
      ON early_access_registrations (created_at);
  `);

  dbInstance = db;
  return dbInstance;
}

export function checkDatabaseHealth(): boolean {
  const db = getDb();
  const row = db.prepare('SELECT 1 AS ok').get() as { ok: number } | undefined;
  return row?.ok === 1;
}

export function insertEarlyAccessRegistration(input: {
  fullName: string;
  email: string;
  phone: string;
  ipHash: string | null;
}): EarlyAccessRecord {
  const db = getDb();

  const existing = db
    .prepare('SELECT id FROM early_access_registrations WHERE email = ? LIMIT 1')
    .get(input.email) as { id: number } | undefined;

  if (existing) {
    throw new DuplicateEmailError();
  }

  try {
    const insertStmt = db.prepare(`
      INSERT INTO early_access_registrations (full_name, email, phone_e164, ip_hash)
      VALUES (?, ?, ?, ?)
    `);
    const info = insertStmt.run(
      input.fullName,
      input.email,
      input.phone,
      input.ipHash
    );

    const inserted = db
      .prepare(`
        SELECT id, full_name AS fullName, email, phone_e164 AS phone, created_at AS createdAt
        FROM early_access_registrations
        WHERE id = ?
      `)
      .get(info.lastInsertRowid) as unknown as EarlyAccessRecord | undefined;

    if (!inserted) throw new Error('Registration insert did not return a row');
    return inserted;
  } catch (err: unknown) {
    const sqliteErr = err as { errcode?: number };
    if (sqliteErr?.errcode === 2067) {
      throw new DuplicateEmailError();
    }
    throw err;
  }
}


