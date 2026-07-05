# Trackr — Plan

## Phase 1: CLI core (current)
- Config schema + wizard (`trackr init`)
- SQLite storage, one `snapshots` table:
  `(id, platform, account, metric, value, captured_at)`
- Extractor interface + YouTube extractor (official API, ship first —
  it's the only platform with a stable free API)
- Telegram public-channel extractor (no auth needed, subscriber count is
  public via the Bot API `getChatMemberCount` or web preview scrape)
- `trackr fetch` command wired to run all configured extractors
- `trackr report` — basic table output (via `cli-table3` or similar)

## Platform priority (from Notion "Пляцоўкі" tracker)

Reviewed the `Пляцоўкі` database — 15 platforms tracked, prioritized by the
`Узровень` field. Extractor work should land in this order:

- **Топ-5 (build first):** Instagram, LinkedIn (personal profile), Telegram ✅,
  YouTube ✅, TikTok
- **Звычайны:** Patreon, Threads, Substack, Medium, Twitter/X
- **Мінімальны:** LinkedIn (showcase page), Mastodon, Bluesky
- **Not yet leveled / not configured:** Spotify (for Podcasters), Reddit

`prastoradev` is checked on most rows — that's the flag for "already wired
into prastora.dev", i.e. a signal for the Phase 4 Jamstack badge, not for CLI
build priority.

## Phase 1.5: More official / no-auth extractors

These platforms have stable public APIs that need no cookies, so they belong
in the same low-risk tier as YouTube and Telegram — do these before touching
anything cookie-based.

- [ ] **Mastodon** (`vkl.world/@ivanklm`) — public REST API,
  `GET /api/v1/accounts/lookup?acct=ivanklm` returns `followers_count`, no
  auth needed for public instance data.
- [ ] **Bluesky** (`ikby.tech`) — AT Protocol public endpoint,
  `GET https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=ikby.tech`
  returns `followersCount`, no auth needed.
- [ ] **Reddit** (not yet added as a row in the Notion table — add it first)
  — profile `.json` endpoints (`/user/<name>/about.json`) work unauthenticated
  for low request volume, but Reddit tightened third-party API access in 2023;
  verify current behavior before relying on it, and be ready to fall back to
  a registered OAuth app if anonymous reads get blocked.

## Phase 2: Cookie-based / fragile-scrape extractors

- Firefox cookie reader (`cookies.sqlite` direct read, unencrypted on FF)
- Rate limiting / jitter between requests, hard cap on frequency
- Per-platform tasks, in priority order:
  - [ ] **Twitter/X** (`ikbytech`) — authenticated GraphQL endpoints, same
    pattern as gallery-dl's twitter extractor; expect to re-patch whenever X
    rotates query IDs or tightens auth. (Stub already in
    `src/extractors/twitter.ts`.)
  - [ ] **Instagram** (`ikbytech`) — cookie-based session request to the
    private web API; poll less frequently than X, higher flag risk.
  - [ ] **LinkedIn** — two Notion rows share one extractor: personal profile
    (`ivanklimchuk`, Топ-5) and showcase page (`104646301`, Мінімальны).
    LinkedIn is the most aggressive platform about detecting and rate-limiting
    automation — treat this as best-effort, poll least frequently of all
    extractors, and don't be surprised if it needs to be paused entirely.
  - [ ] **Threads** (`@ikbytech`) — Meta ships an official Threads API now
    (OAuth + app review), but it may not expose follower count for a personal
    account without extra permissions. Start by reusing the same Meta login
    session as Instagram (same cookie jar); fall back to the official API only
    if that turns out more stable.
  - [ ] **TikTok** (`ikbytech`) — no usable public follower-count API without
    a business partnership. Plan: fetch the public profile page and parse the
    follower count out of the embedded JSON blob TikTok ships with the page
    (`SIGI_STATE` / `__UNIVERSAL_DATA_FOR_REHYDRATION__` depending on which
    version of the page renders). No cookies strictly required, but TikTok's
    bot protection makes this the most likely extractor to break silently —
    budget time to re-check it periodically.

## Phase 2.5: Public-page scraping (no login, no official API)

No auth needed for these, but there's also no stable API — parsing is against
public HTML/embedded JSON, so treat these as similarly fragile to Phase 2.

- [ ] **Patreon** (`ikbytech`) — the public creator page embeds patron count
  in its HTML/JSON without requiring login.
- [ ] **Medium** (`@ikbytech`) — public profile page has follower count in an
  embedded JSON blob, no login needed.
- [ ] **Substack** (`@ikbytech`) — subscriber count is normally private to the
  author and not shown on the public page; confirm whether it's exposed
  anywhere public before building this. If not, it needs the author's
  authenticated dashboard session (cookie-based, same tier as Phase 2).
- [ ] **Spotify for Podcasters** (`ikbynews`) — no public stats API; requires
  the creator dashboard session (cookie-based). Not in Топ-5, so lowest
  priority of the whole list.

## Phase 3: Notifications
- Weekly digest via Telegram bot (delta vs last snapshot, per account)
- Optional email digest via SMTP for people without Telegram

## Phase 4: Jamstack / static-site integration
Goal: let a stats snapshot show up on a Jamstack site (e.g. prastora.dev,
built with Astro) without standing up a server.

Approach — pick based on how "live" the numbers need to be:

**Option A — Committed JSON, build-time read (simplest, recommended first)**
- `trackr export --format json --out data/stats.json` writes a small JSON
  file (latest values + optionally last N snapshots per account).
- A cron job runs `trackr fetch && trackr export` and commits `data/stats.json`
  to the site's repo (or a git submodule / separate `trackr-data` repo).
- Astro reads it at build time via a content collection or a simple
  `import stats from '../data/stats.json'`, renders a badge/widget component.
- Push triggers a rebuild (Netlify/Vercel/Cloudflare Pages webhook on commit).
- Pro: zero runtime infra, fits fully static hosting.
- Con: numbers are only as fresh as the last deploy.

**Option B — Small public endpoint, client-side fetch**
- Publish the exported JSON somewhere fetchable at runtime: a GitHub Gist
  (raw URL), a Cloudflare KV + Worker, or even a file served from the same
  self-hosted box running the cron job.
- Astro component fetches client-side (`fetch()` in a small island / React
  component) so numbers update without a rebuild.
- Pro: live-ish numbers without rebuilding the whole site.
- Con: one more piece of infra to keep running (though trivial given existing
  self-hosting setup).

**Deliverable for this phase:** an `@trackr/astro` component package
(`<FollowerBadge account="..." />` style) that takes either a local JSON
import (Option A) or a URL (Option B) and renders a small stat/sparkline,
reusing the charting approach later shared with the Tauri UI.

## Phase 5: Tauri desktop UI (separate package: `trackr-ui`)
- Wraps the same CLI core — Tauri app calls into the Node logic (either as a
  bundled sidecar binary, or by porting hot-path logic to a Tauri/Rust
  command if performance ever matters, which it won't at this data volume).
- Wizard becomes real dialog screens (`@clack/prompts` flow maps 1:1 to
  Tauri form screens — same questions, same config schema, different UI).
- Reads the same SQLite file as the CLI, adds charts (`recharts`/`visx`).
- Distribution model: source-available on GitHub, paid builds/updates
  (one-time price, TablePlus/Tower-style) — see business notes below.

## Business notes (non-binding, revisit after Phase 1-2 usage)
- CLI core: open source (MIT), donations-based. This is what earns trust for
  a tool that reads browser session cookies.
- Tauri UI: source-available, paid packaged builds. Core logic stays
  auditable; payment is for polish + convenience, not for locked-away code.
- No hosted/SaaS layer planned unless there's clear pull for it later.
