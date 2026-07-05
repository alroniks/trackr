import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Reddit's unauthenticated `.json` endpoints still work for low-volume
 * personal use as of writing, but Reddit tightened third-party API access in
 * 2023 — if this starts getting blocked, it needs a registered OAuth app
 * instead. See docs/PLAN.md Phase 1.5.
 */
export class RedditExtractor implements Extractor {
  platform = "reddit" as const;

  async fetch(username: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const res = await fetch(`https://www.reddit.com/user/${username}/about.json`, {
      headers: { "User-Agent": "trackr/0.1 (personal stats CLI)" },
    });
    if (!res.ok) {
      throw new Error(`Reddit lookup failed for u/${username}: ${res.status}`);
    }
    const json = (await res.json()) as { data: { subreddit?: { subscribers: number } } };
    const subscribers = json.data.subreddit?.subscribers;
    if (typeof subscribers !== "number") {
      throw new Error(`No follower count found for u/${username}`);
    }
    return [{ metric: "followers", value: subscribers }];
  }
}
