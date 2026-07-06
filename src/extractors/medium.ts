import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import { parseCompactCount } from "../net/parse-compact-count.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Public profile page, no login needed — Medium's Cloudflare check passes
 * fine with a real headless browser (unlike Patreon's, see docs/PLAN.md).
 * Needs Playwright anyway since the follower count isn't in the initial
 * HTML, only after Medium's JS renders the page. Follower-count visibility
 * seems to vary per account (some profiles just don't show it — not
 * something this extractor can fix), but when present it's plain DOM text,
 * no embedded JSON blob despite what was originally assumed. Large counts
 * are abbreviated ("83K followers") with no hidden exact-value attribute
 * anywhere in the DOM (unlike X/Instagram/Threads) — same precision
 * tradeoff as YouTube's cookie-based fallback.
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
        throw new Error(
          `Could not find a follower count for ${username} (account may not exist, may not show followers publicly, or Medium changed its page layout)`
        );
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
