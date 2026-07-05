import { getDb } from "./db.js";
import type { Metric, Platform } from "../config/schema.js";

export function insertSnapshot(
  platform: Platform,
  account: string,
  metric: Metric,
  value: number
): void {
  const db = getDb();
  db.prepare(
    `INSERT INTO snapshots (platform, account, metric, value, captured_at)
     VALUES (?, ?, ?, ?, ?)`
  ).run(platform, account, metric, value, new Date().toISOString());
}

export function latestSnapshots() {
  const db = getDb();
  return db
    .prepare(
      `SELECT platform, account, metric, value, MAX(captured_at) as captured_at
       FROM snapshots GROUP BY platform, account, metric`
    )
    .all();
}
