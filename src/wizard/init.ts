import * as p from "@clack/prompts";
import { saveConfig } from "../config/store.js";
import type { TrackrConfig, Platform, Metric } from "../config/schema.js";

export async function runInitWizard(): Promise<void> {
  p.intro("trackr init");

  const platforms = (await p.multiselect({
    message: "Which platforms do you want to track?",
    options: [
      { value: "youtube", label: "YouTube (official API, most stable)" },
      { value: "twitter", label: "X / Twitter (cookie-based, less stable)" },
      { value: "instagram", label: "Instagram (cookie-based)" },
      { value: "telegram", label: "Telegram channel (public, no auth)" },
    ],
  })) as Platform[];

  const accounts = [];
  for (const platform of platforms) {
    const handle = (await p.text({
      message: `Handle / channel ID for ${platform}:`,
    })) as string;

    const metrics = (await p.multiselect({
      message: `Which metrics for ${platform}?`,
      options: [
        { value: "followers", label: "Follower / subscriber count" },
        { value: "views", label: "Views" },
        { value: "engagement", label: "Engagement (likes/comments)" },
      ],
    })) as Metric[];

    accounts.push({ platform, handle, metrics });
  }

  let youtubeApiKey: string | undefined;
  if (platforms.includes("youtube")) {
    youtubeApiKey = (await p.text({
      message: "YouTube Data API key (from console.cloud.google.com):",
    })) as string;
  }

  const browser = (await p.select({
    message: "Which browser holds your login cookies?",
    options: [
      { value: "firefox", label: "Firefox" },
      { value: "chrome", label: "Chrome (coming soon)" },
      { value: "manual", label: "None needed / I'll skip cookie-based platforms" },
    ],
  })) as "firefox" | "chrome" | "manual";

  const schedule = (await p.select({
    message: "How often should trackr fetch data?",
    options: [
      { value: "weekly", label: "Weekly (recommended)" },
      { value: "daily", label: "Daily" },
      { value: "manual", label: "I'll run it myself" },
    ],
  })) as "weekly" | "daily" | "manual";

  const wantsNotify = await p.confirm({
    message: "Send a summary after each run via Telegram bot?",
  });

  const config: TrackrConfig = {
    accounts,
    browser,
    schedule,
    youtubeApiKey,
    notify: {
      enabled: !!wantsNotify,
      channel: wantsNotify ? "telegram" : "none",
    },
  };

  saveConfig(config);

  p.outro(
    schedule === "manual"
      ? "Config saved. Run `trackr fetch` whenever you like."
      : `Config saved. Add this to your crontab: 0 9 * * ${
          schedule === "weekly" ? "1" : "*"
        } trackr fetch`
  );
}
