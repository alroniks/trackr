import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — no public stats API for Spotify for Podcasters; requires the
 * creator dashboard session (cookie-based). Not in Топ-5, so lowest
 * priority of the whole list. See docs/PLAN.md Phase 2.5.
 */
export class SpotifyExtractor implements Extractor {
  platform = "spotify" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("SpotifyExtractor is not implemented yet (see docs/PLAN.md)");
  }
}
