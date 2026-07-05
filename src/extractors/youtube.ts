import { google } from "googleapis";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

export class YoutubeExtractor implements Extractor {
  platform = "youtube" as const;

  constructor(private apiKey: string) {}

  async fetch(channelId: string, metrics: Metric[]): Promise<MetricReading[]> {
    const youtube = google.youtube({ version: "v3", auth: this.apiKey });
    const res = await youtube.channels.list({
      id: [channelId],
      part: ["statistics"],
    });

    const stats = res.data.items?.[0]?.statistics;
    if (!stats) throw new Error(`No stats found for channel ${channelId}`);

    const readings: MetricReading[] = [];
    if (metrics.includes("followers") && stats.subscriberCount) {
      readings.push({
        metric: "followers",
        value: Number(stats.subscriberCount),
      });
    }
    if (metrics.includes("views") && stats.viewCount) {
      readings.push({ metric: "views", value: Number(stats.viewCount) });
    }
    return readings;
  }
}
