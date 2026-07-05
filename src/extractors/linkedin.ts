import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — LinkedIn has no free public API for follower counts and is the
 * most aggressive platform about detecting/rate-limiting automation. Covers
 * both the personal profile and showcase page rows via one cookie-based
 * session once implemented. See docs/PLAN.md Phase 2.
 */
export class LinkedinExtractor implements Extractor {
  platform = "linkedin" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("LinkedinExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
