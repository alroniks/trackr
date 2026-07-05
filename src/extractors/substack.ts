import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — subscriber count is normally private to the author and not shown
 * on the public page. Needs the author's authenticated dashboard session
 * (cookie-based) unless a public exposure is found. See docs/PLAN.md
 * Phase 2.5.
 */
export class SubstackExtractor implements Extractor {
  platform = "substack" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("SubstackExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
