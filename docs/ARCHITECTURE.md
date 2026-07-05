# Trackr — Architecture

## Data flow
`trackr init` (wizard) writes an `AccountConfig[]` to local config (via `conf`)
→ `trackr fetch` loads config, runs the configured `Extractor` per account →
each reading is inserted as a row in the local SQLite `snapshots` table →
`trackr report` / `trackr export` read back from that table.

## Modules
- `config/` — zod schema for the CLI's own settings (accounts, schedule,
  notify target) and a thin load/save wrapper around `conf`. This is the only
  place that knows the on-disk config format.
- `extractors/` — one file per platform, each exporting a class that
  implements `Extractor` (`src/extractors/types.ts`). Extractors take a handle
  and a list of requested metrics and return readings; they know nothing about
  storage or config.
- `cookies/` — browser cookie jar readers, used only by extractors that need
  an authenticated session (X/Twitter, Instagram). Isolated from extractors so
  a cookie-reading bug can't corrupt fetch logic and vice versa.
- `storage/` — SQLite connection + schema (`db.ts`) and the query helpers
  extractors' results are persisted through (`snapshots.ts`). No extractor
  talks to the DB directly.
- `export/` — turns stored snapshots into files for downstream consumers
  (Jamstack sites, see `docs/PLAN.md` Phase 4).
- `notify/` — digest senders (Telegram bot first). Reads from storage, has no
  knowledge of extractors.
- `wizard/` — interactive first-run setup (`@clack/prompts`), only place that
  talks to the user; produces a `TrackrConfig` and hands it to `config/store`.
- `cli.ts` — wires commands (`commander`) to the modules above. Should stay
  thin — command handlers call into modules, they don't contain logic.

## Why this separation
Each platform's API/scraping surface breaks independently and on its own
schedule (see `AGENTS.md` principle 4). Keeping extractors, cookie access,
storage, and notification as separate modules means a break in one (e.g. X
rotates its GraphQL query IDs) is a one-file fix that can't ripple into
storage or the wizard.
