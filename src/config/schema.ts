import { z } from "zod";

export const MetricSchema = z.enum(["followers", "engagement", "views"]);
export type Metric = z.infer<typeof MetricSchema>;

export const PlatformSchema = z.enum([
  "youtube",
  "twitter",
  "instagram",
  "telegram",
  "threads",
  "mastodon",
  "bluesky",
  "reddit",
  "linkedin",
  "tiktok",
  "patreon",
  "medium",
  "substack",
  "spotify",
]);
export type Platform = z.infer<typeof PlatformSchema>;

export const AccountConfigSchema = z.object({
  platform: PlatformSchema,
  handle: z.string(), // e.g. channel id, @handle, telegram channel username
  metrics: z.array(MetricSchema),
});
export type AccountConfig = z.infer<typeof AccountConfigSchema>;

export const NotifyConfigSchema = z.object({
  enabled: z.boolean(),
  channel: z.enum(["telegram", "email", "none"]).default("none"),
  telegramBotToken: z.string().optional(),
  telegramChatId: z.string().optional(),
});

export const TrackrConfigSchema = z.object({
  accounts: z.array(AccountConfigSchema),
  browser: z.enum(["firefox", "chrome", "manual"]).default("firefox"),
  schedule: z.enum(["weekly", "daily", "manual"]).default("weekly"),
  notify: NotifyConfigSchema,
  youtubeApiKey: z.string().optional(),
});
export type TrackrConfig = z.infer<typeof TrackrConfigSchema>;
