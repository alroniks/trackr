import type { Metric, Platform } from "../config/schema.js";

export interface MetricReading {
  metric: Metric;
  value: number;
}

export interface Extractor {
  platform: Platform;
  /** Fetch current readings for one account handle. */
  fetch(handle: string, metrics: Metric[]): Promise<MetricReading[]>;
}
