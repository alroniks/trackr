import { chromium } from "playwright";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import { loadMetricoolStorageState } from "../metricool/session.js";
import { desktopUserAgent } from "../net/desktop-user-agent.js";

/**
 * Metricool aggregates views/likes/engagement across every network the
 * user has connected there, which none of our own per-platform extractors
 * can do without per-post math. Handle is `<blogId>:<userId>` (both visible
 * in Metricool's own dashboard URLs, e.g.
 * `app.metricool.com/evolution/brandSummary?blogId=X&userId=Y`).
 *
 * Deliberately never returns a `followers` reading even if requested: not
 * every network the user tracks locally is connected in Metricool (e.g.
 * Twitter/X needs a paid plan there), so Metricool's follower numbers can
 * disagree with our own per-platform extractors — those stay the source of
 * truth for `followers`, Metricool is only for the metrics we have no other
 * way to get.
 */
export class MetricoolExtractor implements Extractor {
  platform = "metricool" as const;

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    const [blogId, userId] = handle.split(":");
    if (!blogId || !userId) {
      throw new Error(`Expected handle in "blogId:userId" form, got "${handle}"`);
    }

    const storageState = loadMetricoolStorageState();
    const browser = await chromium.launch();
    try {
      const context = await browser.newContext({
        userAgent: desktopUserAgent(browser),
        storageState,
      });
      const page = await context.newPage();
      await page.goto(
        `https://app.metricool.com/evolution/brandSummary?blogId=${encodeURIComponent(blogId)}&userId=${encodeURIComponent(userId)}`,
        { waitUntil: "networkidle", timeout: 45000 }
      );

      if (page.url().includes("/login")) {
        throw new Error(
          "Metricool redirected to login — saved session likely expired. Run `trackr metricool-login` again."
        );
      }

      // TODO: page structure not yet confirmed live — filled in after inspecting
      // the real, logged-in brandSummary page.
      const readings: MetricReading[] = [];
      return readings.filter((r) => metrics.includes(r.metric));
    } finally {
      await browser.close();
    }
  }
}
