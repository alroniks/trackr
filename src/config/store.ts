import Conf from "conf";
import { TrackrConfig, TrackrConfigSchema } from "./schema.js";

const store = new Conf<{ config: TrackrConfig }>({ projectName: "trackr" });

export function saveConfig(config: TrackrConfig): void {
  const parsed = TrackrConfigSchema.parse(config);
  store.set("config", parsed);
}

export function loadConfig(): TrackrConfig | undefined {
  const raw = store.get("config");
  if (!raw) return undefined;
  return TrackrConfigSchema.parse(raw);
}

export function configPath(): string {
  return store.path;
}
