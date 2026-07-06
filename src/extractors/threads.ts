import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Public profile pages need no login at all (confirmed live — no cookies
 * required, unlike Instagram/X). But same as Instagram, Threads is a
 * client-rendered React app: the initial HTML has no follower data, it only
 * shows up after Threads' own JS runs. So this still drives a real headless
 * browser (Playwright) and reads the follower count out of the DOM's
 * `title` attribute (exact count next to the abbreviated "12.3K"-style
 * visible text) — same pattern as `instagram.ts`/`twitter.ts`, just without
 * needing a cookie jar.
 */
export class ThreadsExtractor implements Extractor {
  platform = "threads" as const;

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const username = handle.replace(/^@/, "");
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({ userAgent: desktopUserAgent(browser) });
      const page = await context.newPage();
      await page.goto(`https://www.threads.com/@${encodeURIComponent(username)}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });

      const handleResult = await page
        .waitForFunction(
          () => {
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              if (/followers/i.test(node.textContent ?? "")) {
                const container = (node.parentElement as Element | null)?.closest("a, li, div, span");
                const title = container?.querySelector("[title]")?.getAttribute("title");
                if (title) return title;
              }
            }
            return null;
          },
          { timeout: 20000 }
        )
        .catch(() => undefined);

      const count = handleResult ? ((await handleResult.jsonValue()) as string | null) : null;
      if (!count) {
        throw new Error(
          `Could not find a follower count for ${username} (account may not exist, or Threads changed its page layout)`
        );
      }

      const value = Number(count.replace(/,/g, ""));
      if (Number.isNaN(value)) {
        throw new Error(`Threads follower count for ${username} wasn't a number: "${count}"`);
      }

      return [{ metric: "followers", value }];
    } finally {
      await browser.close();
    }
  }
}
