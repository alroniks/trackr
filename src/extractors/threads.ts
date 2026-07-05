import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — Meta's official Threads API needs OAuth + app review and may not
 * expose follower count for a personal account. Plan is to try the shared
 * Instagram cookie session first, fall back to the official API if that's
 * more stable. See docs/PLAN.md Phase 2.
 */
export class ThreadsExtractor implements Extractor {
  platform = "threads" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("ThreadsExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
