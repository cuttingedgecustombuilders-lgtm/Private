import 'server-only';
import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

// The office database: one SQLite file on the machine that runs Weekly Horse.
// Rows are stored as JSON per collection, with a revision number that goes up on every change so browsers know when to refresh.
export type Db = DatabaseSync;

export function openDb(file: string): Db {
  if (file !== ':memory:') mkdirSync(dirname(file), { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA synchronous = NORMAL;
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS entities (coll TEXT NOT NULL, id TEXT NOT NULL, json TEXT NOT NULL, PRIMARY KEY (coll, id));
    CREATE TABLE IF NOT EXISTS cells (key TEXT PRIMARY KEY, json TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS accounts (user_id TEXT PRIMARY KEY, username TEXT NOT NULL UNIQUE COLLATE NOCASE, hash TEXT NOT NULL, created_at TEXT NOT NULL);
    CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, user_id TEXT NOT NULL, expires_at INTEGER NOT NULL);
    INSERT OR IGNORE INTO meta (key, value) VALUES ('rev', '0');
  `);
  return db;
}

let shared: Db | null = null;
export function officeDb(): Db {
  return (shared ??= openDb(join(process.env.WH_DATA_DIR ?? join(process.cwd(), 'data'), 'weekly-horse.db')));
}

export function tx<T>(db: Db, fn: () => T): T {
  db.exec('BEGIN IMMEDIATE');
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
}
export const getRev = (db: Db): number => Number((db.prepare("SELECT value FROM meta WHERE key='rev'").get() as { value: string }).value);
export const bumpRev = (db: Db): number => { db.prepare("UPDATE meta SET value = CAST(value AS INTEGER) + 1 WHERE key='rev'").run(); return getRev(db); };
