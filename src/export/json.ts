import { writeFileSync, mkdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { latestSnapshots } from "../storage/snapshots.js";

interface SnapshotRow {
  platform: string;
  account: string;
  metric: string;
  value: number;
  captured_at: string;
}

/**
 * Writes the latest known value per (platform, account, metric) — i.e. one
 * fetch cycle's worth of data — to a JSON file. The filename carries that
 * fetch's own date rather than today's (they can differ if export runs
 * later than the fetch it's exporting), so repeated exports don't silently
 * clobber each other, and the date is repeated inside the JSON body itself
 * (`capturedAt`) so consumers don't have to parse it back out of the
 * filename.
 */
export function exportLatestFetch(outDir: string): string {
  const snapshots = latestSnapshots() as SnapshotRow[];
  if (snapshots.length === 0) {
    throw new Error("No snapshots to export yet — run `trackr fetch` first.");
  }

  const capturedAt = snapshots.reduce(
    (max, s) => (s.captured_at > max ? s.captured_at : max),
    snapshots[0].captured_at
  );
  const dateStamp = capturedAt.slice(0, 10); // YYYY-MM-DD

  if (!existsSync(outDir)) mkdirSync(outDir, { recursive: true });
  const path = join(outDir, `trackr-${dateStamp}.json`);
  writeFileSync(path, JSON.stringify({ capturedAt, snapshots }, null, 2));
  return path;
}
