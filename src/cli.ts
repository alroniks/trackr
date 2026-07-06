#!/usr/bin/env node
import { createRequire } from "node:module";
import { Command } from "commander";
import { runInitWizard } from "./wizard/init.js";
import { editAccount, removeAccount } from "./wizard/edit.js";
import { configPath, loadConfig } from "./config/store.js";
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
import { MetricoolExtractor } from "./extractors/metricool.js";
import { runMetricoolLogin } from "./metricool/session.js";
import type { MetricReading } from "./extractors/types.js";
import { PlatformSchema, type AccountConfig, type TrackrConfig } from "./config/schema.js";
import { insertSnapshot, latestSnapshots, latestValueFor, seriesSnapshots } from "./storage/snapshots.js";
import { exportLatestFetch } from "./export/json.js";

const require = createRequire(import.meta.url);
const { version } = require("../package.json") as { version: string };

const program = new Command();
program.name("trackr").description("Local-first social stats tracker").version(version);

program.command("init").description("Run first-time setup wizard").action(runInitWizard);

program
  .command("metricool-login")
  .description(
    "One-time interactive login to Metricool (opens a real browser window) — needed because its " +
      "session lives in localStorage, not a cookie Firefox's jar can hand over"
  )
  .action(runMetricoolLogin);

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
      return new TiktokExtractor().fetch(account.handle, account.metrics);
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
    case "metricool":
      return new MetricoolExtractor().fetch(account.handle, account.metrics);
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
          if (r.note) {
            console.log(`⚠ ${account.platform}/${account.handle} ${r.metric} = ${r.value} (${r.note})`);
          } else {
            console.log(`✓ ${account.platform}/${account.handle} ${r.metric} = ${r.value}`);
          }
        }
      } catch (err) {
        failures++;
        const message = err instanceof Error ? err.message : String(err);
        console.error(`✗ ${account.platform}/${account.handle} failed: ${message}`);

        // Provider failed for the whole account this cycle — carry the last
        // known value forward per metric instead of leaving a gap, so the
        // series a consumer reads (report/export) always has a data point
        // for this run, just a stale one flagged as such.
        for (const metric of account.metrics) {
          const fallback = latestValueFor(account.platform, account.handle, metric);
          if (fallback === undefined) continue;
          insertSnapshot(account.platform, account.handle, metric, fallback, true);
          console.log(
            `⚠ ${account.platform}/${account.handle} ${metric} = ${fallback} (fallback: reused last known value, provider failed this run)`
          );
        }
      }
    }

    if (failures > 0) {
      console.error(
        `\n${failures} of ${accountsToFetch.length} account(s) failed to fetch. See errors above.`
      );
      process.exitCode = 1;
    }
  });

function formatSeriesTable(series: ReturnType<typeof seriesSnapshots>, limit: number) {
  const labels = Array.from({ length: limit }, (_, i) => (i === limit - 1 ? "latest" : `-${limit - 1 - i}`));
  return series.map((s) => {
    const row: Record<string, string | number> = { platform: s.platform, account: s.account, metric: s.metric };
    const padCount = limit - s.points.length;
    for (let i = 0; i < limit; i++) {
      const point = i < padCount ? undefined : s.points[i - padCount];
      row[labels[i]] = point ? (point.isFallback ? `${point.value}*` : point.value) : "";
    }
    return row;
  });
}

program
  .command("report")
  .description("Print latest known values, or a --series of the last N fetches per platform/account/metric")
  .option(
    "-s, --series [count]",
    "Print the last N fetches per platform/account/metric (default 10, `*` marks a fallback/carried-over value) instead of just the latest"
  )
  .action((opts: { series?: string | true }) => {
    if (opts.series === undefined) {
      console.table(latestSnapshots());
      return;
    }
    const count = opts.series === true ? 10 : Number(opts.series);
    console.table(formatSeriesTable(seriesSnapshots(count), count));
  });

program
  .command("export")
  .description("Write the latest fetch's snapshot values to a JSON file named with that fetch's date")
  .option("-o, --out <dir>", "Output directory", "data/exports")
  .action((opts: { out: string }) => {
    console.log(`Wrote ${exportLatestFetch(opts.out)}`);
  });

const configCommand = program
  .command("config")
  .description("Show the current configuration (accounts, browser, schedule, notify)")
  .action(() => {
    const config = loadConfig();
    if (!config) {
      console.error("No config found. Run `trackr init` first.");
      process.exit(1);
    }
    printConfigReport(config);
    console.log(`\nConfig file: ${configPath()}`);
  });

configCommand
  .command("edit <platform> [handle]")
  .description(
    "Edit an existing account's handle/metrics (pass handle to disambiguate when a platform has more than one)"
  )
  .action(async (platform: string, handle: string | undefined) => {
    const parsed = PlatformSchema.safeParse(platform);
    if (!parsed.success) {
      console.error(`Unknown platform "${platform}". Valid platforms: ${PlatformSchema.options.join(", ")}`);
      process.exit(1);
    }
    await editAccount(parsed.data, handle);
  });

configCommand
  .command("remove <platform> [handle]")
  .description("Remove a configured account (pass handle to disambiguate when a platform has more than one)")
  .action(async (platform: string, handle: string | undefined) => {
    const parsed = PlatformSchema.safeParse(platform);
    if (!parsed.success) {
      console.error(`Unknown platform "${platform}". Valid platforms: ${PlatformSchema.options.join(", ")}`);
      process.exit(1);
    }
    await removeAccount(parsed.data, handle);
  });

program.parse();
