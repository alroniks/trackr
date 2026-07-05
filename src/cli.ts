#!/usr/bin/env node
import { Command } from "commander";
import { runInitWizard } from "./wizard/init.js";
import { loadConfig } from "./config/store.js";
import { YoutubeExtractor } from "./extractors/youtube.js";
import { insertSnapshot, latestSnapshots } from "./storage/snapshots.js";

const program = new Command();
program.name("trackr").description("Local-first social stats tracker");

program.command("init").description("Run first-time setup wizard").action(runInitWizard);

program
  .command("fetch")
  .description("Run one polling cycle for all configured accounts")
  .action(async () => {
    const config = loadConfig();
    if (!config) {
      console.error("No config found. Run `trackr init` first.");
      process.exit(1);
    }

    for (const account of config.accounts) {
      if (account.platform === "youtube" && config.youtubeApiKey) {
        const extractor = new YoutubeExtractor(config.youtubeApiKey);
        const readings = await extractor.fetch(account.handle, account.metrics);
        for (const r of readings) {
          insertSnapshot("youtube", account.handle, r.metric, r.value);
          console.log(`youtube/${account.handle} ${r.metric} = ${r.value}`);
        }
      }
      // twitter/instagram/telegram extractors plug in the same way once built
    }
  });

program
  .command("report")
  .description("Print latest known values")
  .action(() => {
    console.table(latestSnapshots());
  });

program.parse();
