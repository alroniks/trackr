import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Stub — X/Twitter has no free stable API for follower counts, so this will
 * need to go through cookie-based session requests (see src/cookies/firefox.ts)
 * against the authenticated GraphQL endpoints, same approach gallery-dl uses.
 * Expect this to need re-patching whenever X rotates query IDs or auth.
 */
export class TwitterExtractor implements Extractor {
  platform = "twitter" as const;

  async fetch(_handle: string, _metrics: Metric[]): Promise<MetricReading[]> {
    throw new Error("TwitterExtractor is not implemented yet (Phase 2, see docs/PLAN.md)");
  }
}
