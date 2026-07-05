import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * AT Protocol public API — no auth needed to read a public profile.
 * Handle is the account's Bluesky actor id (DID or custom domain handle,
 * e.g. "ikby.tech").
 */
export class BlueskyExtractor implements Extractor {
  platform = "bluesky" as const;

  async fetch(actor: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const res = await fetch(
      `https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=${encodeURIComponent(actor)}`
    );
    if (!res.ok) {
      throw new Error(`Bluesky lookup failed for ${actor}: ${res.status}`);
    }
    const json = (await res.json()) as { followersCount: number };
    return [{ metric: "followers", value: json.followersCount }];
  }
}
