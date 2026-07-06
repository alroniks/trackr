import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { parseCompactCount } from "../net/parse-compact-count.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Subscriber count is private to the author (confirmed live: the public
 * page's embedded state has `subscriber_count: false`), so this needs the
 * author's own logged-in dashboard session — cookie-based, same tier as
 * Instagram/LinkedIn/TikTok. Uses Playwright rather than plain HTTP because
 * the dashboard is a client-rendered app; also note the dashboard never
 * fires a `domcontentloaded`-style "finished loading" event (looks like a
 * long-lived connection), so this waits on navigation `commit` plus a fixed
 * settle delay instead of the load-state waits other extractors use.
 */
export class SubstackExtractor implements Extractor {
  platform = "substack" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const subdomain = handle.replace(/^@/, "");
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
      await page.goto(`https://${encodeURIComponent(subdomain)}.substack.com/publish/home`, {
        waitUntil: "commit",
        timeout: 30000,
      });
      await page.waitForTimeout(6000);

      const countText = await page.evaluate(() => {
        const candidates = Array.from(document.querySelectorAll("body *"));
        const label = candidates.find(
          (el) => el.children.length === 0 && /total subscribers/i.test(el.textContent ?? "")
        );
        if (!label) return null;

        let container = label.parentElement;
        for (let i = 0; i < 5 && container; i++) {
          const text = (container as HTMLElement).innerText?.trim() ?? "";
          const match = text.match(/^Total subscribers\s*\n?\s*([\d,.]+[KMB]?)/i);
          if (match) return match[1];
          container = container.parentElement;
        }
        return null;
      });

      if (!countText) {
        throw new Error(
          `Could not find subscriber count for ${subdomain} (cookies may be expired, not logged in as this publication's author, or Substack changed its dashboard layout)`
        );
      }

      const value = parseCompactCount(countText);
      if (value === undefined) {
        throw new Error(`Substack subscriber count for ${subdomain} wasn't parseable: "${countText}"`);
      }

      return [{ metric: "followers", value }];
    } finally {
      await browser.close();
    }
  }
}
