import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import { parseCompactCount } from "../net/parse-compact-count.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Public profile page, no login needed — Medium's Cloudflare check passes
 * fine with a real headless browser (unlike Patreon's, see docs/PLAN.md).
 * Needs Playwright anyway since the follower count isn't in the initial
 * HTML, only after Medium's JS renders the page. When present it's plain
 * DOM text, no embedded JSON blob despite what was originally assumed.
 * Large counts are abbreviated ("83K followers") with no hidden exact-value
 * attribute anywhere in the DOM (unlike X/Instagram/Threads) — same
 * precision tradeoff as YouTube's cookie-based fallback.
 *
 * Confirmed live: profiles with zero followers show no "N followers" text
 * at all — just a bare "Follow" button, nothing in the page's JSON-LD
 * either — so a missing count can't be told apart from a genuinely-zero
 * one from the DOM alone. Rather than throw and drop the account from a
 * `trackr fetch` run every time, this reports 0 with a `note` so the value
 * still lands in stats but the CLI flags it as unconfirmed.
 */
export class MediumExtractor implements Extractor {
  platform = "medium" as const;

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const username = handle.replace(/^@/, "");
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({ userAgent: desktopUserAgent(browser) });
      const page = await context.newPage();
      await page.goto(`https://medium.com/@${encodeURIComponent(username)}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });

      const handleResult = await page
        .waitForFunction(
          () => {
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              const match = node.textContent?.match(/([\d.,]+[KMB]?)\s*followers/i);
              if (match) return match[1];
            }
            return null;
          },
          { timeout: 20000 }
        )
        .catch(() => undefined);

      const countText = handleResult ? ((await handleResult.jsonValue()) as string | null) : null;
      if (!countText) {
        const notFound = await page.evaluate(() => /page not found/i.test(document.body.innerText));
        if (notFound) {
          throw new Error(`Medium account ${username} doesn't seem to exist (page not found)`);
        }
        return [
          {
            metric: "followers",
            value: 0,
            note: `No follower count shown on ${username}'s Medium page — likely 0 followers, but could also mean Medium changed its page layout`,
          },
        ];
      }

      const value = parseCompactCount(countText);
      if (value === undefined) {
        throw new Error(`Medium follower count for ${username} wasn't parseable: "${countText}"`);
      }

      return [{ metric: "followers", value }];
    } finally {
      await browser.close();
    }
  }
}
