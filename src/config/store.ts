import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { TrackrConfig, TrackrConfigSchema } from "./schema.js";

const CONFIG_DIR = join(homedir(), ".trackr");
const CONFIG_PATH = join(CONFIG_DIR, "config.json");

/** Where the old `conf`-package dependency used to hide the config, by platform. */
function legacyConfigPath(): string {
  const home = homedir();
  switch (process.platform) {
    case "darwin":
      return join(home, "Library", "Preferences", "trackr-nodejs", "config.json");
    case "win32":
      return join(process.env.APPDATA ?? join(home, "AppData", "Roaming"), "trackr-nodejs", "Config", "config.json");
    default:
      return join(process.env.XDG_CONFIG_HOME ?? join(home, ".config"), "trackr-nodejs", "config.json");
  }
}

/**
 * One-time move from the old `conf` location (buried under an OS-specific
 * preferences dir) to a plain `~/.trackr/config.json` dotfile, so the config
 * lives somewhere discoverable without reading the source.
 */
function migrateLegacyConfig(): void {
  if (existsSync(CONFIG_PATH)) return;
  const legacyPath = legacyConfigPath();
  if (!existsSync(legacyPath)) return;

  const legacy = JSON.parse(readFileSync(legacyPath, "utf8"));
  if (!legacy?.config) return;

  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(legacy.config, null, 2));
  console.log(`Migrated existing config from ${legacyPath} to ${CONFIG_PATH}.`);
}

export function saveConfig(config: TrackrConfig): void {
  const parsed = TrackrConfigSchema.parse(config);
  mkdirSync(CONFIG_DIR, { recursive: true });
  writeFileSync(CONFIG_PATH, JSON.stringify(parsed, null, 2));
}

export function loadConfig(): TrackrConfig | undefined {
  migrateLegacyConfig();
  if (!existsSync(CONFIG_PATH)) return undefined;
  return TrackrConfigSchema.parse(JSON.parse(readFileSync(CONFIG_PATH, "utf8")));
}

export function configPath(): string {
  return CONFIG_PATH;
}
