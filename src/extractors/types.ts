import type { Metric, Platform } from "../config/schema.js";

export interface MetricReading {
  metric: Metric;
  value: number;
  /** Set when `value` is a fallback rather than a confirmed read — surfaced to the user, not persisted. */
  note?: string;
}

export interface Extractor {
  platform: Platform;
  /** Fetch current readings for one account handle. */
  fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]>;
}
