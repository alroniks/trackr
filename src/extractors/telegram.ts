import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";
import { fetchWithRetry } from "../net/fetch-with-retry.js";
import { parseCompactCount } from "../net/parse-compact-count.js";

/**
 * Public channel preview page (`t.me/s/<channel>`) — no bot, no token, no
 * auth at all. Confirmed live simpler than the Bot API's
 * `getChatMemberCount`, which needed a bot created and added to the
 * channel just to read a number the channel already shows anyone. Large
 * channels show an abbreviated count ("11.8M subscribers"), same precision
 * tradeoff as YouTube/Medium's cookie/DOM-based fallbacks.
 */
export class TelegramExtractor implements Extractor {
  platform = "telegram" as const;

  async fetch(channelUsername: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const res = await fetchWithRetry(`https://t.me/s/${encodeURIComponent(channelUsername)}`, {
      headers: { "user-agent": "Mozilla/5.0" },
    });
    if (!res.ok) {
      throw new Error(`Telegram preview page lookup failed for ${channelUsername}: ${res.status} ${res.statusText}`);
    }

    const html = await res.text();
    const match = html.match(/counter_value">([^<]+)<\/span>\s*<span class="counter_type">subscribers/);
    if (!match) {
      throw new Error(
        `Could not find a subscriber count for ${channelUsername} (channel may not exist, may be private, or Telegram changed its preview page layout)`
      );
    }

    const value = parseCompactCount(match[1]);
    if (value === undefined) {
      throw new Error(`Telegram subscriber count for ${channelUsername} wasn't parseable: "${match[1]}"`);
    }

    return [{ metric: "followers", value }];
  }
}
