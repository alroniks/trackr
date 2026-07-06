import { google } from "googleapis";
import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import type { Cookie } from "../cookies/types.js";
import { getCookieHeader } from "../cookies/index.js";
import { fetchWithRetry } from "../net/fetch-with-retry.js";
import { parseCompactCount } from "../net/parse-compact-count.js";

function extractSubscriberCount(html: string): number | undefined {
  const match = html.match(/var ytInitialData = (\{.*?\});/s);
  if (!match) return undefined;

  let data: unknown;
  try {
    data = JSON.parse(match[1]);
  } catch {
    return undefined;
  }

  // Layout has changed shape more than once; try both the older and current renderer paths.
  const header = (data as any)?.header;
  const text: string | undefined =
    header?.c4TabbedHeaderRenderer?.subscriberCountText?.simpleText ??
    header?.pageHeaderRenderer?.content?.pageHeaderViewModel?.metadata?.contentMetadataViewModel
      ?.metadataRows?.[1]?.metadataParts?.[0]?.text?.content;

  return text ? parseCompactCount(text) : undefined;
}

/**
 * Official Data API when an API key is configured — exact counts, most
 * stable (see AGENTS.md principle 3). Falls back to a cookie-authenticated
 * scrape of the public channel page when no key is set, so the platform
 * still works with just a Firefox login like the other Топ-5 extractors.
 * The scrape only yields an approximate, rounded subscriber count (YouTube
 * displays "12.3K", not an exact number) and no view count — configure an
 * API key for exact data.
 */
export class YoutubeExtractor implements Extractor {
  platform = "youtube" as const;

  constructor(
    private apiKey: string | undefined,
    private cookies: Cookie[] = []
  ) {}

  async fetch(channelId: string, metrics: Metric[]): Promise<MetricReading[]> {
    return this.apiKey
      ? this.fetchViaApi(channelId, metrics, this.apiKey)
      : this.fetchViaCookies(channelId, metrics);
  }

  private async fetchViaApi(
    channelId: string,
    metrics: Metric[],
    apiKey: string
  ): Promise<MetricReading[]> {
    const youtube = google.youtube({ version: "v3", auth: apiKey });
    const res = await youtube.channels.list({ id: [channelId], part: ["statistics"] });

    const stats = res.data.items?.[0]?.statistics;
    if (!stats) throw new Error(`No stats found for channel ${channelId}`);

    const readings: MetricReading[] = [];
    if (metrics.includes("followers") && stats.subscriberCount) {
      readings.push({ metric: "followers", value: Number(stats.subscriberCount) });
    }
    if (metrics.includes("views") && stats.viewCount) {
      readings.push({ metric: "views", value: Number(stats.viewCount) });
    }
    return readings;
  }

  private async fetchViaCookies(channelId: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    // Raw channel IDs (`UC` + 22 chars) live under `/channel/{id}`; anything
    // else is a vanity handle (confirmed live: `/channel/ikbytech/about`
    // 404s, `/@ikbytech/about` doesn't), so it needs the `/@handle` path
    // instead — with any leading `@` the user already typed stripped first
    // to avoid doubling it.
    const path = /^UC[\w-]{22}$/.test(channelId)
      ? `channel/${encodeURIComponent(channelId)}`
      : `@${encodeURIComponent(channelId.replace(/^@/, ""))}`;

    const res = await fetchWithRetry(
      `https://www.youtube.com/${path}/about`,
      {
        headers: {
          cookie: getCookieHeader(this.cookies),
          "user-agent": "Mozilla/5.0",
          "accept-language": "en-US,en;q=0.9",
        },
      }
    );
    if (!res.ok) {
      throw new Error(`YouTube channel page lookup failed for ${channelId}: ${res.status} ${res.statusText}`);
    }

    const count = extractSubscriberCount(await res.text());
    if (count === undefined) {
      throw new Error(
        `Could not find a subscriber count for ${channelId} (channel may hide its count, or YouTube's page layout changed)`
      );
    }
    return [{ metric: "followers", value: count }];
  }
}
