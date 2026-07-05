import { writeFileSync } from "node:fs";
import { latestSnapshots } from "../storage/snapshots.js";

export function exportJson(outPath: string): void {
  const snapshots = latestSnapshots();
  writeFileSync(outPath, JSON.stringify(snapshots, null, 2));
}
