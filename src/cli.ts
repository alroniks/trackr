#!/usr/bin/env node
import { Command } from "commander";
import { runInitWizard } from "./wizard/init.js";
import { loadConfig } from "./config/store.js";
import { printConfigReport } from "./config/report.js";
import { getCookies } from "./cookies/index.js";
import { YoutubeExtractor } from "./extractors/youtube.js";
import { TelegramExtractor } from "./extractors/telegram.js";
import { InstagramExtractor } from "./extractors/instagram.js";
import { LinkedinExtractor } from "./extractors/linkedin.js";
import { TiktokExtractor } from "./extractors/tiktok.js";
import { TwitterExtractor } from "./extractors/twitter.js";
import { MastodonExtractor } from "./extractors/mastodon.js";
import { BlueskyExtractor } from "./extractors/bluesky.js";
import { ThreadsExtractor } from "./extractors/threads.js";
import { MediumExtractor } from "./extractors/medium.js";
import { SubstackExtractor } from "./extractors/substack.js";
import { PatreonExtractor } from "./extractors/patreon.js";
import type { MetricReading } from "./extractors/types.js";
import { PlatformSchema, type AccountConfig, type TrackrConfig } from "./config/schema.js";
import { insertSnapshot, latestSnapshots } from "./storage/snapshots.js";

const program = new Command();
program.name("trackr").description("Local-first social stats tracker");

program.command("init").description("Run first-time setup wizard").action(runInitWizard);

async function fetchAccount(account: AccountConfig, config: TrackrConfig): Promise<MetricReading[]> {
  switch (account.platform) {
    case "youtube": {
      const cookies = config.youtubeApiKey ? [] : getCookies("youtube.com", config.browser);
      return new YoutubeExtractor(config.youtubeApiKey, cookies).fetch(account.handle, account.metrics);
    }
    case "telegram":
      return new TelegramExtractor().fetch(account.handle, account.metrics);
    case "instagram":
      return new InstagramExtractor(getCookies("instagram.com", config.browser)).fetch(
        account.handle,
        account.metrics
      );
    case "linkedin":
      return new LinkedinExtractor(getCookies("linkedin.com", config.browser)).fetch(
        account.handle,
        account.metrics
      );
    case "tiktok":
      return new TiktokExtractor(getCookies("tiktok.com", config.browser)).fetch(
        account.handle,
        account.metrics
      );
    case "twitter":
      return new TwitterExtractor(getCookies("x.com", config.browser)).fetch(
        account.handle,
        account.metrics
      );
    case "mastodon":
      return new MastodonExtractor().fetch(account.handle, account.metrics);
    case "bluesky":
      return new BlueskyExtractor().fetch(account.handle, account.metrics);
    case "threads":
      return new ThreadsExtractor().fetch(account.handle, account.metrics);
    case "medium":
      return new MediumExtractor().fetch(account.handle, account.metrics);
    case "substack":
      return new SubstackExtractor(getCookies("substack.com", config.browser)).fetch(
        account.handle,
        account.metrics
      );
    case "patreon":
      return new PatreonExtractor(getCookies("patreon.com", config.browser)).fetch(
        account.handle,
        account.metrics
      );
    default:
      throw new Error(`No extractor wired up yet for platform "${account.platform}" (see docs/PLAN.md).`);
  }
}

function collectPlatform(value: string, previous: string[]): string[] {
  return previous.concat(
    value
      .split(",")
      .map((v) => v.trim())
      .filter(Boolean)
  );
}

program
  .command("fetch")
  .description("Run one polling cycle for all configured accounts")
  .option(
    "-p, --platform <platform>",
    "Only fetch this platform (repeatable, or comma-separated). Omit to fetch everything configured.",
    collectPlatform,
    [] as string[]
  )
  .action(async (opts: { platform: string[] }) => {
    const config = loadConfig();
    if (!config) {
      console.error("No config found. Run `trackr init` first.");
      process.exit(1);
    }

    for (const platform of opts.platform) {
      if (!PlatformSchema.safeParse(platform).success) {
        console.error(`Unknown platform "${platform}". Valid platforms: ${PlatformSchema.options.join(", ")}`);
        process.exit(1);
      }
    }

    const requested = opts.platform.length > 0 ? new Set(opts.platform) : undefined;
    const accountsToFetch = requested
      ? config.accounts.filter((a) => requested.has(a.platform))
      : config.accounts;

    if (requested && accountsToFetch.length === 0) {
      console.error(`No configured account matches platform(s): ${[...requested].join(", ")}`);
      process.exit(1);
    }

    let failures = 0;
    for (const account of accountsToFetch) {
      try {
        const readings = await fetchAccount(account, config);
        for (const r of readings) {
          insertSnapshot(account.platform, account.handle, r.metric, r.value);
          console.log(`✓ ${account.platform}/${account.handle} ${r.metric} = ${r.value}`);
        }
      } catch (err) {
        failures++;
        const message = err instanceof Error ? err.message : String(err);
        console.error(`✗ ${account.platform}/${account.handle} failed: ${message}`);
      }
    }

    if (failures > 0) {
      console.error(
        `\n${failures} of ${accountsToFetch.length} account(s) failed to fetch. See errors above.`
      );
      process.exitCode = 1;
    }
  });

program
  .command("report")
  .description("Print latest known values")
  .action(() => {
    console.table(latestSnapshots());
  });

program
  .command("config")
  .description("Show the current configuration (accounts, browser, schedule, notify)")
  .action(() => {
    const config = loadConfig();
    if (!config) {
      console.error("No config found. Run `trackr init` first.");
      process.exit(1);
    }
    printConfigReport(config);
  });

program.parse();
