import type { TrackrConfig } from "./schema.js";
import { PLATFORMS } from "./platforms.js";

/** Presents the current config the same way `trackr report` presents snapshots. */
export function printConfigReport(config: TrackrConfig): void {
  console.log("Configured accounts:");
  console.table(
    config.accounts.map((a) => ({
      platform: a.platform,
      handle: a.handle,
      metrics: a.metrics.join(", "),
    }))
  );

  console.log(`Browser for cookie auth: ${config.browser}`);
  console.log(`Fetch schedule: ${config.schedule}`);
  console.log(
    `Notifications: ${config.notify.enabled ? `${config.notify.channel} (enabled)` : "disabled"}`
  );
  console.log(`YouTube API key: ${config.youtubeApiKey ? "configured" : "not set"}`);

  const configuredPlatforms = new Set(config.accounts.map((a) => a.platform));
  const configurable = PLATFORMS.filter((p) => p.implemented && !configuredPlatforms.has(p.value));
  const notYetSupported = PLATFORMS.filter((p) => !p.implemented && !configuredPlatforms.has(p.value));

  if (configurable.length > 0) {
    console.log(
      `\nNot yet configured (run \`trackr init\` to add): ${configurable.map((p) => p.value).join(", ")}`
    );
  }
  if (notYetSupported.length > 0) {
    console.log(`Not built yet (see docs/PLAN.md): ${notYetSupported.map((p) => p.value).join(", ")}`);
  }
}
