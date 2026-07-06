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
  storage or config. Most fetch via plain HTTP (`net/fetchWithRetry`);
  `twitter.ts`, `instagram.ts`, `threads.ts`, `medium.ts`, `substack.ts`, and
  `patreon.ts` are the exceptions, driving a real headless browser
  (`playwright`) — X and Instagram's plain-HTTP endpoints reject hand-crafted
  requests regardless of valid cookies; Threads/Medium are client-rendered
  with no data in their initial HTML even though their pages need no login
  at all; Substack/Patreon need the author's own dashboard session and that
  dashboard is a client-rendered app too (see `AGENTS.md` stack notes). All
  six keep that entirely inside their own file, same as any other extractor;
  `net/parse-compact-count.ts` (shared between `youtube.ts` and `medium.ts`,
  both need to turn "12.3K"-style abbreviated text into a number) and
  `net/desktop-user-agent.ts` (shared by all five Chromium-driven extractors
  — builds the `newContext({ userAgent })` string from the browser's own
  reported version instead of a hand-picked one, since Playwright's real
  default UA both says "HeadlessChrome" and goes stale the moment
  `playwright install` bundles a newer Chromium; a stale one is what
  triggered a real "your browser is out of date" banner on Substack) are the
  two bits shared across extractor files. `patreon.ts` is also the one
  extractor using Playwright's Firefox engine instead of Chromium (see
  `AGENTS.md`) — Firefox's own default UA needs no such correction.
  LinkedIn and YouTube's cookie-based paths, and TikTok's cookie-less public
  scrape, are confirmed still working over plain HTTP, so they weren't
  converted. TikTok is a special case: it sends **no** cookies at all — a
  logged-in Firefox session now trips TikTok's WAF (flat 403, or a 200
  "Please wait..." JS-challenge page), while a fully anonymous request
  reliably gets the real profile page (see `AGENTS.md`).
- `cookies/` — Firefox cookie jar reader, used only by extractors that need
  an authenticated session (X/Twitter, Instagram, LinkedIn, Substack,
  Patreon). Firefox is the only supported browser — Chrome encrypts its
  cookie store via the OS keychain instead of a plain sqlite file, so it's
  not a "not built yet" gap, it's just unsupported. Isolated from extractors
  so a cookie-reading bug can't corrupt fetch logic and vice versa.
  `cookies/index.ts` is the facade extractors call (throws a clear error
  when "manual" browser mode is configured) so extractors never touch
  `firefox.ts` directly. `firefox.ts` also exports `checkFirefoxAvailable()`,
  a non-throwing prerequisite check the init wizard runs so a missing/broken
  Firefox install is flagged at setup time instead of surfacing later as a
  `trackr fetch` failure.
- `net/` — `fetchWithRetry`, the single shared HTTP call point for extractors
  (retry/backoff for network errors and 429/5xx). Keeps that logic out of
  each per-platform file, per `AGENTS.md` code conventions.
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
and Instagram tightening anti-bot checks, Threads/Medium/Substack/Patreon
simply never having had a static HTML fallback, or Patreon needing a
different Playwright browser engine entirely — between them what pushed
`twitter.ts`, `instagram.ts`, `threads.ts`, `medium.ts`, `substack.ts`, and
`patreon.ts` to Playwright while the rest stayed on plain HTTP) is a
one-file fix that can't ripple into storage or the wizard.
