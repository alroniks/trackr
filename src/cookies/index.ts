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

export function getCookieHeader(cookies: Cookie[]): string {
  return cookies.map((c) => `${c.name}=${c.value}`).join("; ");
}

export function getCookieValue(cookies: Cookie[], name: string): string | undefined {
  return cookies.find((c) => c.name === name)?.value;
}
