import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Drives a real (headless) browser instead of calling Instagram's old
 * `web_profile_info` REST endpoint directly — that endpoint now reliably
 * 429s even with a valid, fresh login (confirmed live: the same cookies
 * load the real profile page fine in an actual browser, which internally
 * uses a different, multiplexed `/api/graphql` endpoint whose request shape
 * isn't worth chasing). Instead we let Instagram's own JS render the
 * profile and read the follower count out of the DOM: it renders as
 * `<span title="515">515</span>` (exact count in the `title` attribute,
 * an abbreviated string like "12.3K" as the visible text) next to a
 * "followers" label — same title-attribute pattern X uses for exact counts.
 */
export class InstagramExtractor implements Extractor {
  platform = "instagram" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(username: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({ userAgent: desktopUserAgent(browser) });
      await context.addCookies(
        this.cookies.map((c) => ({
          name: c.name,
          value: c.value,
          domain: c.domain.startsWith(".") ? c.domain : `.${c.domain}`,
          path: "/",
        }))
      );

      const page = await context.newPage();
      await page.goto(`https://www.instagram.com/${encodeURIComponent(username)}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });

      const handle = await page
        .waitForFunction(
          () => {
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              if (/followers/i.test(node.textContent ?? "")) {
                const container = (node.parentElement as Element | null)?.closest("a, li, div");
                const title = container?.querySelector("[title]")?.getAttribute("title");
                if (title) return title;
              }
            }
            return null;
          },
          { timeout: 20000 }
        )
        .catch(() => undefined);

      const count = handle ? ((await handle.jsonValue()) as string | null) : null;
      if (!count) {
        throw new Error(
          `Could not find a follower count for ${username} (cookies may be expired, or Instagram changed its page layout)`
        );
      }

      const value = Number(count.replace(/,/g, ""));
      if (Number.isNaN(value)) {
        throw new Error(`Instagram follower count for ${username} wasn't a number: "${count}"`);
      }

      return [{ metric: "followers", value }];
    } finally {
      await browser.close();
    }
  }
}
