import type { Platform } from "./schema.js";

export interface PlatformInfo {
  value: Platform;
  label: string;
  /** Has a real extractor behind it — vs. still throwing "not implemented yet". */
  implemented: boolean;
}

/** Single source of truth for platform metadata, shared by the wizard and the config report. */
export const PLATFORMS: PlatformInfo[] = [
  { value: "youtube", label: "YouTube (official API, or cookie-based if no key)", implemented: true },
  { value: "instagram", label: "Instagram (cookie-based)", implemented: true },
  {
    value: "linkedin",
    label: "LinkedIn personal profile or Page (cookie-based)",
    implemented: true,
  },
  { value: "telegram", label: "Telegram channel (public, no auth)", implemented: true },
  { value: "tiktok", label: "TikTok (public page scrape)", implemented: true },
  { value: "twitter", label: "X / Twitter (cookie-based, less stable)", implemented: true },
  { value: "mastodon", label: "Mastodon (public API, no auth)", implemented: true },
  { value: "bluesky", label: "Bluesky (public API, no auth)", implemented: true },
  { value: "threads", label: "Threads (public page, no auth)", implemented: true },
  { value: "medium", label: "Medium (public page, no auth)", implemented: true },
  { value: "substack", label: "Substack (cookie-based, author dashboard)", implemented: true },
  { value: "patreon", label: "Patreon (cookie-based, author dashboard)", implemented: true },
  {
    value: "metricool",
    label: "Metricool (cross-network summary — views/likes/engagement, own login session)",
    implemented: true,
  },
];
