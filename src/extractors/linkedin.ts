import { randomUUID } from "node:crypto";
import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { getCookieHeader } from "../cookies/index.js";
import { fetchWithRetry } from "../net/fetch-with-retry.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";
import { parseCompactCount } from "../net/parse-compact-count.js";

const COMPANY_PREFIX = "company:";

/**
 * LinkedIn is the most aggressive platform about detecting/rate-limiting
 * automation — treat this as best-effort, poll least frequently of all
 * extractors, and don't be surprised if it needs pausing. See docs/PLAN.md.
 *
 * A `company:` prefix on the handle (e.g. `company:prastoradev`) switches
 * this to LinkedIn's organization Voyager endpoint instead of the
 * personal-profile page, so one account config entry per LinkedIn Page/
 * profile is enough without adding a separate config field just for this
 * platform.
 *
 * The two paths use entirely different techniques because LinkedIn retired
 * the old profile networkinfo API (confirmed live: `410 Gone`) with no REST
 * successor found, while the organization Voyager endpoint is still alive:
 * - Company pages: cookie-based Voyager API request. LinkedIn no longer
 *   hands out a `JSESSIONID` cookie on an ordinary logged-in page load
 *   (confirmed live, absent from Firefox's jar), so this mints its own csrf
 *   token and sends it as both the `JSESSIONID` cookie and the `csrf-token`
 *   header — confirmed live that LinkedIn's check here is a plain
 *   double-submit (header must equal cookie), not a server-issued token.
 * - Personal profiles: drives a real headless browser instead and reads the
 *   follower count straight out of the rendered page text (e.g. "2,885
 *   followers", exact count, no embedded API call needed at all — LinkedIn's
 *   newer profile page ships it server-rendered). Plain `chromium.launch()`
 *   hits LinkedIn's automation fingerprinting though: even `/feed/` fell
 *   back to a login wall despite valid cookies (confirmed live), gone once
 *   launched with `--disable-blink-features=AutomationControlled` plus
 *   patching `navigator.webdriver` — LinkedIn's bot check for full-page
 *   navigation is measurably stricter than for direct Voyager API calls.
 */
export class LinkedinExtractor implements Extractor {
  platform = "linkedin" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    const followerCount = handle.startsWith(COMPANY_PREFIX)
      ? await this.fetchCompanyFollowers(handle.slice(COMPANY_PREFIX.length))
      : await this.fetchProfileFollowers(handle);

    const readings: MetricReading[] = [];
    if (metrics.includes("followers")) {
      readings.push({ metric: "followers", value: followerCount });
    }
    return readings;
  }

  private headers(): Record<string, string> {
    const csrfToken = `ajax:${randomUUID().replace(/-/g, "")}`;
    return {
      cookie: `${getCookieHeader(this.cookies)}; JSESSIONID="${csrfToken}"`,
      "csrf-token": csrfToken,
      "x-restli-protocol-version": "2.0.0",
      "user-agent": "Mozilla/5.0",
    };
  }

  private async fetchProfileFollowers(publicIdentifier: string): Promise<number> {
    const browser = await chromium.launch({ args: ["--disable-blink-features=AutomationControlled"] });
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
      await context.addInitScript(() => {
        Object.defineProperty(navigator, "webdriver", { get: () => undefined });
      });

      const page = await context.newPage();
      await page.goto(`https://www.linkedin.com/in/${encodeURIComponent(publicIdentifier)}/`, {
        waitUntil: "domcontentloaded",
        timeout: 30000,
      });

      const handleResult = await page
        .waitForFunction(
          () => {
            const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
            let node: Node | null;
            while ((node = walker.nextNode())) {
              const match = node.textContent?.match(/([\d,.]+)\s*followers/i);
              if (match) return match[1];
            }
            return null;
          },
          { timeout: 20000, polling: 250 }
        )
        .catch(() => undefined);

      const countText = handleResult ? ((await handleResult.jsonValue()) as string | null) : null;
      if (!countText) {
        throw new Error(
          `Could not find a follower count for ${publicIdentifier} (cookies may be expired, or LinkedIn changed its page layout)`
        );
      }

      const value = parseCompactCount(countText);
      if (value === undefined) {
        throw new Error(`LinkedIn follower count for ${publicIdentifier} wasn't parseable: "${countText}"`);
      }
      return value;
    } finally {
      await browser.close();
    }
  }

  private async fetchCompanyFollowers(universalName: string): Promise<number> {
    const res = await fetchWithRetry(
      `https://www.linkedin.com/voyager/api/organization/companies?q=universalName&universalName=${encodeURIComponent(universalName)}`,
      { headers: this.headers() }
    );
    if (!res.ok) {
      throw new Error(
        `LinkedIn company lookup failed for ${universalName}: ${res.status} ${res.statusText} (cookies may be expired or LinkedIn flagged the request)`
      );
    }

    const json = (await res.json()) as {
      elements?: { followingInfo?: { followerCount?: number } }[];
    };
    const followerCount = json.elements?.[0]?.followingInfo?.followerCount;
    if (typeof followerCount !== "number") {
      throw new Error(`LinkedIn returned no follower count for company "${universalName}" (cookies may be expired)`);
    }
    return followerCount;
  }
}
