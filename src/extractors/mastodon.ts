import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Public Mastodon REST API — no auth needed to look up a public account's
 * follower count. Handle format: "user@instance.tld" (e.g. "ivanklm@vkl.world").
 */
export class MastodonExtractor implements Extractor {
  platform = "mastodon" as const;

  async fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const [username, instance] = handle.split("@");
    if (!username || !instance) {
      throw new Error(`Expected handle in "user@instance.tld" form, got "${handle}"`);
    }

    const res = await fetch(
      `https://${instance}/api/v1/accounts/lookup?acct=${encodeURIComponent(username)}`
    );
    if (!res.ok) {
      throw new Error(`Mastodon lookup failed for ${handle}: ${res.status}`);
    }
    const json = (await res.json()) as { followers_count: number };
    return [{ metric: "followers", value: json.followers_count }];
  }
}
