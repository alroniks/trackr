import * as p from "@clack/prompts";
import { loadConfig, saveConfig } from "../config/store.js";
import { printConfigReport } from "../config/report.js";
import { PLATFORMS } from "../config/platforms.js";
import { checkFirefoxAvailable } from "../cookies/firefox.js";
import type { TrackrConfig, Platform, Metric, AccountConfig } from "../config/schema.js";

export async function runInitWizard(): Promise<void> {
  p.intro("trackr init");

  const existing = loadConfig();
  if (existing && existing.accounts.length > 0) {
    printConfigReport(existing);
    console.log();
  }

  const configuredPlatforms = new Set(existing?.accounts.map((a) => a.platform));
  const availableOptions = PLATFORMS.filter(
    (info) => info.implemented && !configuredPlatforms.has(info.value)
  ).map((info) => ({ value: info.value, label: info.label }));
  const notYetSupported = PLATFORMS.filter((info) => !info.implemented && !configuredPlatforms.has(info.value));

  let newPlatforms: Platform[] = [];
  if (availableOptions.length === 0) {
    p.note(
      "All implemented platforms are already configured. Remove an account from the config first if you want to reconfigure one.",
      "Nothing new to add"
    );
  } else {
    newPlatforms = (await p.multiselect({
      message: existing
        ? "Which new platforms do you want to add? (already-configured ones are hidden)"
        : "Which platforms do you want to track?",
      options: availableOptions,
      required: false,
    })) as Platform[];
  }

  if (notYetSupported.length > 0) {
    p.note(
      `${notYetSupported.map((info) => info.value).join(", ")} — not built yet, so they're left out here. See docs/PLAN.md.`,
      "Also on the roadmap"
    );
  }

  const newAccounts: AccountConfig[] = [];
  for (const platform of newPlatforms) {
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

    newAccounts.push({ platform, handle, metrics });
  }

  let youtubeApiKey = existing?.youtubeApiKey;
  if (newPlatforms.includes("youtube")) {
    const hasApiKey = await p.confirm({
      message:
        "Do you have a YouTube Data API key? (optional — gives exact counts; skip to use cookie-based scraping instead, like the other platforms)",
    });
    if (hasApiKey) {
      youtubeApiKey = (await p.text({
        message: "YouTube Data API key (from console.cloud.google.com):",
      })) as string;
    }
  }

  const browser = (await p.select({
    message: "Which browser holds your login cookies? (only Firefox is supported — Chrome encrypts its cookie store via the OS keychain)",
    initialValue: existing?.browser,
    options: [
      { value: "firefox", label: "Firefox" },
      { value: "manual", label: "None needed / I'll skip cookie-based platforms" },
    ],
  })) as "firefox" | "manual";

  if (browser === "firefox") {
    const status = checkFirefoxAvailable();
    if (!status.ok) {
      p.note(status.reason, "⚠ Firefox check failed");
    }
  }

  const schedule = (await p.select({
    message: "How often should trackr fetch data?",
    initialValue: existing?.schedule,
    options: [
      { value: "weekly", label: "Weekly (recommended)" },
      { value: "daily", label: "Daily" },
      { value: "manual", label: "I'll run it myself" },
    ],
  })) as "weekly" | "daily" | "manual";

  const wantsNotify = await p.confirm({
    message: "Send a summary after each run via Telegram bot?",
    initialValue: existing?.notify.enabled ?? false,
  });

  let telegramBotToken = existing?.notify.telegramBotToken;
  if (wantsNotify) {
    telegramBotToken = (await p.text({
      message: "Telegram bot token (used to send the summary — create one via @BotFather):",
      initialValue: telegramBotToken,
    })) as string;
  }

  const config: TrackrConfig = {
    accounts: [...(existing?.accounts ?? []), ...newAccounts],
    browser,
    schedule,
    youtubeApiKey,
    notify: {
      enabled: !!wantsNotify,
      channel: wantsNotify ? "telegram" : "none",
      telegramBotToken,
    },
  };

  saveConfig(config);

  console.log();
  printConfigReport(config);
  console.log();

  p.outro(
    schedule === "manual"
      ? "Config saved. Run `trackr fetch` whenever you like."
      : `Config saved. Add this to your crontab: 0 9 * * ${
          schedule === "weekly" ? "1" : "*"
        } trackr fetch`
  );
}
