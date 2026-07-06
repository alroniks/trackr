import type { Cookie } from "./types.js";
import { readFirefoxCookies } from "./firefox.js";
import type { TrackrConfig } from "../config/schema.js";

/**
 * Facade so extractors don't care which browser the cookies came from.
 * Only Firefox is supported — Chrome encrypts its cookie store via the OS
 * keychain (unlike Firefox's plain sqlite file), so it isn't a "not built
 * yet" gap, it's just not supported.
 */
export function getCookies(domain: string, browser: TrackrConfig["browser"]): Cookie[] {
  if (browser === "manual") {
    throw new Error(
      `Cookie-based auth is required for ${domain}, but "manual" browser mode is selected. ` +
        "Run `trackr init` and pick Firefox to use this platform."
    );
  }

  const cookies = readFirefoxCookies(domain);
  if (cookies.length === 0) {
    throw new Error(`No cookies found for ${domain} in Firefox — log in to ${domain} in Firefox first.`);
  }
  return cookies;
}

/**
 * Firefox's cookie jar can hold the same cookie name scoped to both a
 * parent domain and a subdomain (e.g. `bcookie` under both `.linkedin.com`
 * and `.www.linkedin.com`) — a real browser resolves that by specificity,
 * but joining every row as-is sends the name twice in one `Cookie` header,
 * which LinkedIn's API rejects outright with a 400 (confirmed live). Keep
 * only the most specific (longest domain) row per name to match what a
 * browser would actually send.
 */
export function getCookieHeader(cookies: Cookie[]): string {
  const byName = new Map<string, Cookie>();
  for (const cookie of cookies) {
    const existing = byName.get(cookie.name);
    if (!existing || cookie.domain.length > existing.domain.length) {
      byName.set(cookie.name, cookie);
    }
  }
  return [...byName.values()].map((c) => `${c.name}=${c.value}`).join("; ");
}
