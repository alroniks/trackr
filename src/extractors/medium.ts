import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — public profile page has follower count in an embedded JSON blob,
 * no login needed. See docs/PLAN.md Phase 2.5.
 */
export class MediumExtractor implements Extractor {
  platform = "medium" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("MediumExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
