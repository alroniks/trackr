import * as p from "@clack/prompts";
import { loadConfig, saveConfig } from "../config/store.js";
import { printConfigReport } from "../config/report.js";
import { MetricSchema, type AccountConfig, type Platform } from "../config/schema.js";

function findMatches(accounts: AccountConfig[], platform: Platform, handle?: string): AccountConfig[] {
  return accounts.filter((a) => a.platform === platform && (handle === undefined || a.handle === handle));
}

function requireMatches(matches: AccountConfig[], platform: Platform, handle?: string): void {
  if (matches.length > 0) return;
  console.error(
    handle
      ? `No configured account matches ${platform}/${handle}.`
      : `No configured account for platform "${platform}". Run \`trackr init\` to add one.`
  );
  process.exit(1);
}

async function pickAccount(matches: AccountConfig[], verb: string): Promise<AccountConfig> {
  if (matches.length === 1) return matches[0];
  const picked = (await p.select({
    message: `Multiple ${matches[0].platform} accounts configured — which one do you want to ${verb}?`,
    options: matches.map((a) => ({ value: a.handle, label: `${a.handle} (${a.metrics.join(", ")})` })),
  })) as string;
  return matches.find((a) => a.handle === picked)!;
}

export async function editAccount(platform: Platform, handle?: string): Promise<void> {
  const config = loadConfig();
  if (!config) {
    console.error("No config found. Run `trackr init` first.");
    process.exit(1);
  }

  const matches = findMatches(config.accounts, platform, handle);
  requireMatches(matches, platform, handle);

  p.intro("trackr config edit");
  const target = await pickAccount(matches, "edit");

  const newHandle = (await p.text({
    message: `Handle / channel ID for ${platform}:`,
    initialValue: target.handle,
  })) as string;

  const newMetrics = (await p.multiselect({
    message: `Metrics to track for ${platform}/${newHandle}:`,
    options: MetricSchema.options.map((m) => ({ value: m, label: m })),
    initialValues: target.metrics,
  })) as AccountConfig["metrics"];

  target.handle = newHandle;
  target.metrics = newMetrics;
  saveConfig(config);

  console.log();
  printConfigReport(config);
  p.outro(`Updated ${platform}/${newHandle}.`);
}

export async function removeAccount(platform: Platform, handle?: string): Promise<void> {
  const config = loadConfig();
  if (!config) {
    console.error("No config found. Run `trackr init` first.");
    process.exit(1);
  }

  const matches = findMatches(config.accounts, platform, handle);
  requireMatches(matches, platform, handle);

  p.intro("trackr config remove");
  const target = await pickAccount(matches, "remove");

  const confirmed = await p.confirm({
    message: `Remove ${platform}/${target.handle} from config?`,
    initialValue: false,
  });
  if (!confirmed) {
    p.outro("Cancelled.");
    return;
  }

  config.accounts = config.accounts.filter((a) => a !== target);
  saveConfig(config);

  console.log();
  printConfigReport(config);
  p.outro(`Removed ${platform}/${target.handle}.`);
}
