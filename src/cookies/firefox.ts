import Database from "better-sqlite3";
import { existsSync, copyFileSync, unlinkSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { homedir, tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import type { Cookie } from "./types.js";

function findFirefoxProfile(): string {
  // macOS path; extend with linux/windows branches as needed
  const base = join(
    homedir(),
    "Library/Application Support/Firefox/Profiles"
  );
  if (!existsSync(base)) {
    throw new Error(
      "Could not locate Firefox profile directory. Pass a manual path or use --browser manual."
    );
  }
  const profiles = readdirSync(base).filter((p) => p.endsWith(".default-release"));
  if (profiles.length === 0) throw new Error("No default Firefox profile found.");
  return join(base, profiles[0], "cookies.sqlite");
}

/**
 * Firefox locks cookies.sqlite while running. Copy it to a temp file first,
 * same trick gallery-dl/yt-dlp use.
 */
export function readFirefoxCookies(domain: string): Cookie[] {
  const dbPath = findFirefoxProfile();
  const tmpPath = join(tmpdir(), `trackr-cookies-${randomUUID()}.sqlite`);
  copyFileSync(dbPath, tmpPath);

  try {
    const db = new Database(tmpPath, { readonly: true });
    const rows = db
      .prepare(
        `SELECT name, value, host FROM moz_cookies WHERE host LIKE ?`
      )
      .all(`%${domain}%`) as { name: string; value: string; host: string }[];
    db.close();
    return rows.map((r) => ({ name: r.name, value: r.value, domain: r.host }));
  } finally {
    unlinkSync(tmpPath);
  }
}
