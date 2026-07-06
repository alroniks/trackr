# AGENTS.md — Trackr

## What this is
Trackr is a local-first CLI (and later, Tauri desktop UI) that snapshots social
media stats — followers, likes, views, engagement — for accounts the owner
controls, and stores them locally for trend tracking. No server, no accounts,
no SaaS backend. Data lives in a local SQLite file.

## Core principles (do not violate)
1. **Local-first.** No telemetry, no phone-home, no remote storage by default.
   Any future sync/export feature must be opt-in and clearly documented.
2. **Own accounts only.** This is a personal analytics tool, not a scraping-as-
   a-service product. Don't add features that facilitate bulk scraping of
   third-party/competitor accounts.
3. **Prefer official APIs when they exist and are free** (YouTube Data API)
   — configuring one is optional, not required, since every extractor also
   supports a no-key fallback. Fall back to cookie-based session scraping
   otherwise (X/Twitter, Instagram, LinkedIn, Substack, Patreon, and
   YouTube when no API key is set), or plain public-page scraping where no
   auth is needed at all (Telegram, Mastodon, Bluesky, Threads, Medium,
   TikTok — sending a logged-in session cookie actually trips TikTok's WAF,
   see below).
   Telegram in particular started out on the Bot API but that needed a bot
   token for no real benefit — its `t.me/s/<channel>` public preview page
   has the same number with zero setup. Cookie/page scrapes are inherently
   less precise for platforms that abbreviate large counts (e.g. YouTube,
   Medium, Telegram show "12.3K", not an exact number) — that tradeoff is
   expected.
4. **Extractors must be isolated and swappable.** Each platform is a class
   implementing the `Extractor` interface in `src/extractors/types.ts`. When a
   platform's endpoints change (they will), the fix should be contained to
   one file.
5. **Never commit secrets, cookies, or tokens.** `.env`, `data/`, and any
   `*.sqlite` files are gitignored. Config with account handles is fine to
   commit; auth material is not.

## Stack
- TypeScript, Node 22+ (see `.nvmrc`)
- CLI: `commander`
- Wizard/prompts: `@clack/prompts`
- Config storage: `conf`
- Local DB: `better-sqlite3`
- Validation: `zod`
- Cookie reading: custom Firefox `cookies.sqlite` reader (see
  `src/cookies/firefox.ts`) — modeled on how `gallery-dl`/`yt-dlp` do
  `--cookies-from-browser`, reimplemented in TS since no maintained Node
  equivalent of `browser_cookie3` exists.
- Headless browser (X/Twitter, Instagram, Threads, Medium, Substack,
  Patreon): `playwright`. Chromium is the default engine for all of these
  except Patreon. X and Instagram's plain-HTTP endpoints reliably fail even
  with a valid, fresh login — X gates its GraphQL API behind an
  `x-client-transaction-id` header computed by obfuscated frontend JS;
  Instagram's old `web_profile_info` REST endpoint now 429s while the same
  cookies load fine in a real browser (confirmed live — Instagram's current
  frontend uses a multiplexed `/api/graphql` endpoint not worth chasing).
  Threads and Medium need no cookies at all (fully public pages) but are
  still client-rendered with nothing in the initial HTML, so a plain `fetch`
  sees nothing either way. Substack and Patreon need the author's own
  logged-in dashboard session (their subscriber/patron counts aren't public)
  — same cookie-based tier as Instagram/LinkedIn, just read via a
  browser instead of a raw request because the dashboards are client-
  rendered apps. Driving a real browser sidesteps all of it: X's extractor
  intercepts the network response its own JS produces; the rest read the
  count straight out of the rendered DOM. X/Instagram/Threads expose an
  exact count via a `title="515"`-style attribute next to the abbreviated
  "12.3K" visible text; Medium has no such attribute, so its extractor only
  gets the abbreviated number for larger accounts (same precision tradeoff
  as YouTube's cookie fallback) — Substack/Patreon's own dashboards show
  exact numbers directly as plain text, no abbreviation involved. **Patreon
  is the one exception that uses Playwright's *Firefox* engine, not
  Chromium**: its Cloudflare Managed Challenge held even against a real
  Playwright Chromium browser (headless and headed, `navigator.webdriver`
  patched), but passed reliably with Firefox using the same session's
  cookies — not a stealth patch, just matching the browser family that
  actually earned the session's `cf_clearance` cookie. That makes the
  Patreon extractor more fragile than the rest (if Cloudflare tightens
  further there may be no legitimate fallback) — if it starts failing, check
  there first before assuming it's just expired cookies. `npm install` runs
  `playwright install chromium firefox` via `postinstall`; if that's blocked
  by an install-scripts allowlist (as it is in some sandboxes), run it
  manually once. Chromium contexts get their `userAgent` from
  `net/desktop-user-agent.ts`, built from `browser.version()` rather than a
  hardcoded string — Playwright's real default UA both says "HeadlessChrome"
  (a bot signal) and, if hand-picked, goes stale the moment `playwright
  install` bundles a newer Chromium (confirmed live: a stale hardcoded
  version triggered a real "your browser is out of date" banner on
  Substack's dashboard). Firefox's default UA needs no such correction, so
  `patreon.ts` doesn't use this helper. Deliberately not used for
  LinkedIn/TikTok/YouTube — their
  existing plain-HTTP approaches are confirmed still working, and a real
  browser process per fetch is real overhead (seconds not milliseconds,
  much more memory) only worth paying where a plain HTTP request
  structurally can't work. TikTok's plain HTTP request sends **no** cookies
  at all (unlike LinkedIn, which still uses the cookie-based tier above) —
  confirmed live that attaching a logged-in Firefox session cookie jar now
  trips TikTok's WAF (flat 403, or a 200 "Please wait..." JS-challenge page
  even with just the `_waf*` cookies stripped out), while a fully anonymous
  request reliably gets the real profile page with the stats blob intact.

## Commands (target CLI surface)
- `trackr init` — run the setup wizard
- `trackr fetch [--platform <name>...]` — run one polling cycle (omit to
  fetch every configured account; `--platform` is repeatable and/or
  comma-separated)
- `trackr report [--since 30d]` — print a summary table to stdout
- `trackr config` — print the current configuration (accounts, browser, schedule, notify)
- `trackr export --format json --out <path>` — dump snapshots for Jamstack use
- `trackr notify` — send the digest via configured channel (Telegram, email)

## Code conventions
- No default exports; named exports only.
- Every extractor exports one class implementing `Extractor`; no shared mutable
  state between extractors.
- All network calls go through a single `fetchWithRetry` helper (rate-limit
  and backoff logic lives in one place, not duplicated per extractor) —
  except the Playwright-driven X/Twitter, Instagram, Threads, Medium,
  Substack, and Patreon extractors, which necessarily use the browser's own
  networking instead.
- Prefer small pure functions for anything touching stored data, so tests
  don't need a live DB.

## Testing
- `vitest` for unit tests.
- Extractors that hit real network endpoints should have their HTTP layer
  mockable (inject `fetch` or a client, don't call `fetch` directly inline).

## Roadmap context
See `docs/PLAN.md` for phases, including the planned Tauri desktop UI and
Jamstack (Astro) integration. Don't build UI code in this repo yet — that's a
separate phase/package (`trackr-ui`) once the CLI core is stable.

## What NOT to do
- Don't add OAuth flows or a hosted backend — that's a different product
  (deferred, see PLAN.md "Possible future: hosted layer").
- Don't increase polling frequency defaults beyond weekly without explicit
  user config — this is what keeps the tool in a defensible personal-use gray
  zone on platforms whose ToS forbid scraping.
- Don't add features for tracking other people's accounts.
