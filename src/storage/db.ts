import Database from "better-sqlite3";
import { mkdirSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";

const DB_PATH = join(process.cwd(), "data", "trackr.db");

export function getDb(): Database.Database {
  if (!existsSync(dirname(DB_PATH))) mkdirSync(dirname(DB_PATH), { recursive: true });
  const db = new Database(DB_PATH);
  db.exec(`
    CREATE TABLE IF NOT EXISTS snapshots (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      platform TEXT NOT NULL,
      account TEXT NOT NULL,
      metric TEXT NOT NULL,
      value REAL NOT NULL,
      captured_at TEXT NOT NULL
    );
  `);

  // Lightweight forward migration: `is_fallback` was added after this table
  // already shipped, so existing databases need it bolted on rather than
  // recreated (CREATE TABLE IF NOT EXISTS won't add columns to a table that
  // already exists).
  const columns = db.prepare(`PRAGMA table_info(snapshots)`).all() as { name: string }[];
  if (!columns.some((c) => c.name === "is_fallback")) {
    db.exec(`ALTER TABLE snapshots ADD COLUMN is_fallback INTEGER NOT NULL DEFAULT 0;`);
  }

  return db;
}
