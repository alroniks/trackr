import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { getCookieHeader } from "../cookies/index.js";
import { fetchWithRetry } from "../net/fetch-with-retry.js";

const STATS_BLOB_RE = /<script id="__UNIVERSAL_DATA_FOR_REHYDRATION__"[^>]*>(.*?)<\/script>/s;

/**
 * No usable public follower-count API without a business partnership, so
 * this parses the embedded JSON blob TikTok ships with the public profile
 * page. Cookies aren't strictly required but reduce the odds of hitting an
 * interstitial/bot-check page. Most likely extractor to break silently if
 * TikTok changes the page's data blob shape — see docs/PLAN.md.
 */
export class TiktokExtractor implements Extractor {
  platform = "tiktok" as const;

  constructor(private cookies: Cookie[]) {}

  async fetch(username: string, metrics: Metric[]): Promise<MetricReading[]> {
    const res = await fetchWithRetry(`https://www.tiktok.com/@${encodeURIComponent(username)}`, {
      headers: {
        cookie: getCookieHeader(this.cookies),
        "user-agent": "Mozilla/5.0",
      },
    });
    if (!res.ok) {
      throw new Error(`TikTok lookup failed for ${username}: ${res.status} ${res.statusText}`);
    }

    const html = await res.text();
    const match = html.match(STATS_BLOB_RE);
    if (!match) {
      throw new Error(`TikTok page layout changed — could not find stats blob for ${username}`);
    }

    let stats: { followerCount?: number } | undefined;
    try {
      const data = JSON.parse(match[1]);
      stats = data?.__DEFAULT_SCOPE__?.["webapp.user-detail"]?.userInfo?.stats;
    } catch {
      throw new Error(`TikTok stats blob for ${username} was not valid JSON (page layout likely changed)`);
    }
    if (!stats || typeof stats.followerCount !== "number") {
      throw new Error(`TikTok returned no follower stats for ${username} (private account or layout change)`);
    }

    const readings: MetricReading[] = [];
    if (metrics.includes("followers")) {
      readings.push({ metric: "followers", value: stats.followerCount });
    }
    return readings;
  }
}
