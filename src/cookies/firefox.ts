import Database from "better-sqlite3";
import { existsSync, copyFileSync, unlinkSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { homedir, tmpdir } from "node:os";
import { randomUUID } from "node:crypto";
import type { Cookie } from "./types.js";

/**
 * `installs.ini` / the `[InstallXXXX]` section of `profiles.ini` record which
 * profile the current default browser install actually uses, as a
 * `Default=Profiles/<dir>` line. Trust this over guessing by folder name —
 * profile dirs get a numeric suffix appended on migration (e.g.
 * `xxxx.default-release-1781507108044`), so a stale `*.default-release`
 * folder left over from a previous install can otherwise be picked instead
 * of the one actually in use.
 */
function parseIniInstallDefault(iniText: string): string | undefined {
  const match = iniText.match(/^Default=(Profiles[\/\\].+)$/m);
  return match?.[1].trim();
}

/** Older Firefox versions without installs.ini mark the default profile with `Default=1`. */
function parseIniProfileFlag(iniText: string): string | undefined {
  for (const block of iniText.split(/\n(?=\[)/)) {
    if (/^\[Profile\d+\]/.test(block.trim()) && /^Default=1$/m.test(block)) {
      const pathMatch = block.match(/^Path=(.+)$/m);
      if (pathMatch) return pathMatch[1].trim();
    }
  }
  return undefined;
}

function resolveDefaultProfileDir(root: string, profilesDir: string): string {
  const installsIni = existsSync(join(root, "installs.ini"))
    ? readFileSync(join(root, "installs.ini"), "utf8")
    : "";
  const profilesIni = existsSync(join(root, "profiles.ini"))
    ? readFileSync(join(root, "profiles.ini"), "utf8")
    : "";

  const relativePath =
    parseIniInstallDefault(installsIni) ??
    parseIniInstallDefault(profilesIni) ??
    parseIniProfileFlag(profilesIni);

  if (relativePath) {
    const resolved = join(root, relativePath);
    if (existsSync(join(resolved, "cookies.sqlite"))) return resolved;
  }

  // Fall back to any profile dir that actually has cookies, preferring
  // "default-release" (regular Firefox) over other profile names.
  const candidates = readdirSync(profilesDir)
    .filter((name) => existsSync(join(profilesDir, name, "cookies.sqlite")))
    .sort((a, b) => Number(b.includes("default-release")) - Number(a.includes("default-release")));

  if (candidates.length === 0) {
    throw new Error(
      `No Firefox profile with cookies.sqlite found under ${profilesDir}. Log in to the site you're tracking in Firefox first.`
    );
  }
  return join(profilesDir, candidates[0]);
}

/** Throws a specific, actionable error at whichever step fails to find a usable profile. */
export function locateFirefoxCookiesFile(): string {
  // macOS path; extend with linux/windows branches as needed
  const root = join(homedir(), "Library/Application Support/Firefox");
  const profilesDir = join(root, "Profiles");
  if (!existsSync(profilesDir)) {
    throw new Error(
      "Firefox profile directory not found (looked in ~/Library/Application Support/Firefox/Profiles). " +
        "Firefox may not be installed, or has never been run on this machine — trackr only supports " +
        "reading cookies from Firefox."
    );
  }
  return join(resolveDefaultProfileDir(root, profilesDir), "cookies.sqlite");
}

/**
 * Non-throwing prerequisite check, meant for the init wizard so a missing/
 * broken Firefox install is flagged up front instead of surfacing later as
 * a `trackr fetch` failure.
 */
export function checkFirefoxAvailable(): { ok: true } | { ok: false; reason: string } {
  try {
    locateFirefoxCookiesFile();
    return { ok: true };
  } catch (err) {
    return { ok: false, reason: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * Firefox locks cookies.sqlite while running. Copy it to a temp file first,
 * same trick gallery-dl/yt-dlp use.
 */
export function readFirefoxCookies(domain: string): Cookie[] {
  const dbPath = locateFirefoxCookiesFile();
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
