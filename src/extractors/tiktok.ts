import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — no usable public follower-count API without a business
 * partnership. Plan is to parse the embedded JSON blob (SIGI_STATE /
 * __UNIVERSAL_DATA_FOR_REHYDRATION__) off the public profile page — no
 * cookies needed, but TikTok's bot protection makes this fragile.
 * See docs/PLAN.md Phase 2.
 */
export class TiktokExtractor implements Extractor {
  platform = "tiktok" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("TiktokExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
