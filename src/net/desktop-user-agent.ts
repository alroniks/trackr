import type { Browser } from "playwright";

/**
 * Playwright's own default Chromium UA includes "HeadlessChrome" (a real
 * bot-detection signal), and a hand-picked version string goes stale the
 * moment `playwright install` bundles a newer Chromium — both show up as
 * either a fingerprinting tell or a site-side "update your browser" prompt
 * (confirmed live: Substack's dashboard warned about this with a UA
 * hardcoded to Chrome/124 while the real bundled Chromium was on 149).
 * Building the UA from the browser's own reported version keeps it
 * accurate forever and never claims to be headless.
 */
export function desktopUserAgent(browser: Browser): string {
  return `Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${browser.version()} Safari/537.36`;
}
