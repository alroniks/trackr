import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — the public creator page embeds patron count in its HTML/JSON
 * without requiring login. See docs/PLAN.md Phase 2.5.
 */
export class PatreonExtractor implements Extractor {
  platform = "patreon" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("PatreonExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
