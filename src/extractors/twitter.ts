import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Drives a real (headless) browser instead of hand-rolling X's internal
 * GraphQL request. X gates that API behind an `x-client-transaction-id`
 * header computed by an obfuscated algorithm in its own frontend JS bundle
 * (an anti-bot integrity check) on top of a bearer token and query id that
 * both drift over time — reproducing all three by hand is what kept
 * breaking this extractor with 401s even with valid, freshly-logged-in
 * cookies. A real browser sidesteps this entirely: X's own JS computes the
 * header, and we just listen for the `UserByScreenName` network response
 * it produces and read the same `followers_count` field the old approach
 * wanted. Slower (a full browser launch per fetch, seconds not
 * milliseconds) and still depends on that operation name not changing, but
 * far more resistant to the specific churn that broke the API route.
 *
 * Note: as of the 2024 verification changes, X's public `followers_count`
 * reflects verified followers only (the same number the profile page
 * itself displays) — not a total-followers count. That's an X platform
 * change, not a limitation of this extractor.
 */
export class TwitterExtractor implements Extractor {
  platform = "twitter" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const username = handle.replace(/^@/, "");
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

      const profileResponse = context
        .waitForEvent("response", {
          predicate: (res) => res.url().includes("/UserByScreenName"),
          timeout: 20000,
        })
        .catch(() => undefined);

      const page = await context.newPage();
      await page.goto(`https://x.com/${encodeURIComponent(username)}`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });

      const response = await profileResponse;
      if (!response) {
        throw new Error(
          `X profile page for ${username} never loaded its profile data (cookies may be expired, or X changed how the page loads)`
        );
      }
      if (!response.ok()) {
        throw new Error(
          `X lookup failed for ${username}: ${response.status()} ${response.statusText()} (cookies may be expired)`
        );
      }

      const json = (await response.json()) as {
        data?: { user?: { result?: { legacy?: { followers_count?: number } } } };
      };
      const followersCount = json.data?.user?.result?.legacy?.followers_count;
      if (typeof followersCount !== "number") {
        throw new Error(
          `X returned no profile data for ${username} (cookies may be expired, or the account doesn't exist)`
        );
      }

      return [{ metric: "followers", value: followersCount }];
    } finally {
      await browser.close();
    }
  }
}
