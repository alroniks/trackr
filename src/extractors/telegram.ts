import type { Extractor, MetricReading } from "./types.js";
import type { Metric } from "../config/schema.js";

/**
 * Public channel data only — no auth needed. Subscriber count comes from
 * the Bot API's getChatMemberCount, which works for any channel the bot
 * has been added to (or that has publicly readable stats).
 */
export class TelegramExtractor implements Extractor {
  platform = "telegram" as const;

  constructor(private botToken: string) {}

  async fetch(channelUsername: string, metrics: Metric[]): Promise<MetricReading[]> {
    if (!metrics.includes("followers")) return [];

    const res = await fetch(
      `https://api.telegram.org/bot${this.botToken}/getChatMemberCount?chat_id=@${channelUsername}`
    );
    const json = (await res.json()) as { ok: boolean; result?: number; description?: string };
    if (!json.ok || typeof json.result !== "number") {
      throw new Error(`Telegram API error for ${channelUsername}: ${json.description}`);
    }

    return [{ metric: "followers", value: json.result }];
  }
}
