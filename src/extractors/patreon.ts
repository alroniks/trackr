import { firefox } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { parseCompactCount } from "../net/parse-compact-count.js";

/**
 * Patreon sits behind a Cloudflare Managed Challenge that held even against
 * a real Playwright *Chromium* browser (headless and headed, with
 * `navigator.webdriver` patched) — confirmed live. Switching the engine to
 * Playwright's *Firefox* (not a stealth patch, just the browser family that
 * actually earned the session's `cf_clearance` cookie) passes fine, which
 * suggests Cloudflare's check here is tied to the browser fingerprint the
 * clearance cookie was issued for rather than automation detection per se.
 * If this starts failing again, that's the first thing to re-check — this
 * extractor is inherently more fragile than the others for that reason.
 * Reads the creator page's own dashboard view (only visible when
 * authenticated as that page's owner) for "N total" members.
 */
export class PatreonExtractor implements Extractor {
  platform = "patreon" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const username = handle.replace(/^@/, "");
    const browser = await firefox.launch();
    try {
      const context = await browser.newContext();
      await context.addCookies(
        this.cookies.map((c) => ({
          name: c.name,
          value: c.value,
          domain: c.domain.startsWith(".") ? c.domain : `.${c.domain}`,
          path: "/",
        }))
      );

      const page = await context.newPage();
      await page.goto(`https://www.patreon.com/${encodeURIComponent(username)}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });

      const handleResult = await page
        .waitForFunction(
          () => {
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              if (/^\s*total\s*$/i.test(node.textContent ?? "")) {
                const container = (node.parentElement as Element | null)?.parentElement;
                const text = (container as HTMLElement | null)?.innerText?.trim() ?? "";
                const match = text.match(/^([\d,.]+[KMB]?)\s*\n*total/i);
                if (match) return match[1];
              }
            }
            return null;
          },
          { timeout: 20000 }
        )
        .catch(() => undefined);

      const countText = handleResult ? ((await handleResult.jsonValue()) as string | null) : null;
      if (!countText) {
        throw new Error(
          `Could not find member count for ${username} (cookies may be expired, not logged in as this page's owner, or Patreon changed its dashboard layout)`
        );
      }

      const value = parseCompactCount(countText);
      if (value === undefined) {
        throw new Error(`Patreon member count for ${username} wasn't parseable: "${countText}"`);
      }

      return [{ metric: "followers", value }];
    } finally {
      await browser.close();
    }
  }
}
