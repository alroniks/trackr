# Trackr — Plan

## Phase 1: CLI core (current)
- Config schema + wizard (`trackr init`)
- SQLite storage, one `snapshots` table:
  `(id, platform, account, metric, value, captured_at)`
- Extractor interface + YouTube extractor (official API, ship first —
  it's the only platform with a stable free API)
- Telegram public-channel extractor (no auth needed, subscriber count comes
  from the `t.me/s/<channel>` public preview page — simpler than the Bot API
  route this started with, which needed a bot token for no real benefit)
- `trackr fetch` command wired to run all configured extractors
- `trackr report` — basic table output (via `cli-table3` or similar)

## Platform priority (from Notion "Пляцоўкі" tracker)

Reviewed the `Пляцоўкі` database — 15 platforms tracked, prioritized by the
`Узровень` field. Extractor work should land in this order:

- **Топ-5 (build first):** Instagram, LinkedIn (personal profile), Telegram ✅,
  YouTube ✅, TikTok
- **Звычайны:** Patreon, Threads, Substack, Medium, Twitter/X
- **Мінімальны:** LinkedIn (showcase page), Mastodon, Bluesky
- **Dropped (not popular in our market, revisit later):** Spotify (for
  Podcasters), Reddit

`prastoradev` is checked on most rows — that's the flag for "already wired
into prastora.dev", i.e. a signal for the Phase 4 Jamstack badge, not for CLI
build priority.

## Phase 1.5: More official / no-auth extractors

These platforms have stable public APIs that need no cookies, so they belong
in the same low-risk tier as YouTube and Telegram — do these before touching
anything cookie-based.

- [x] **Mastodon** (`vkl.world/@ivanklm`) — public REST API,
  `GET /api/v1/accounts/lookup?acct=ivanklm` returns `followers_count`, no
  auth needed for public instance data.
- [x] **Bluesky** (`ikby.tech`) — AT Protocol public endpoint,
  `GET https://public.api.bsky.app/xrpc/app.bsky.actor.getProfile?actor=ikby.tech`
  returns `followersCount`, no auth needed.
- **Reddit** — was built (public `.json` profile endpoint, no auth), then
  dropped: not a platform this project's audience cares about. Simple enough
  to resurrect from git history if that changes.

## Phase 2: Cookie-based / fragile-scrape extractors

- Firefox cookie reader (`cookies.sqlite` direct read, unencrypted on FF)
- Rate limiting / jitter between requests, hard cap on frequency
- Per-platform tasks, in priority order:
  - [x] **Twitter/X** (`ikbytech`) — a hand-crafted GraphQL request (bearer
    token + cookies, gallery-dl's approach) reliably 401'd even with a fresh
    login, because X now gates that endpoint behind an `x-client-transaction-id`
    header computed by obfuscated JS in its frontend bundle. Switched to
    driving a real headless browser (Playwright) with the same Firefox
    cookies injected, and reading the `UserByScreenName` response it
    produces — X's own JS computes the header, we just listen for the
    result. Note X's public `followers_count` itself is verified-followers-
    only since 2024, not a total-followers count — that's an X change,
    not an extractor limitation.
  - [x] **Instagram** (`ikbytech`) — the old `web_profile_info` REST endpoint
    (instaloader/gallery-dl's approach) reliably 429'd even with a fresh
    login, while a real browser using the same cookies loaded the profile
    fine (Instagram's current frontend calls a multiplexed `/api/graphql`
    endpoint instead). Switched to Playwright, same as Twitter/X: render the
    real page and read the follower count out of the DOM's `title`
    attribute (exact count, not the abbreviated "12.3K" visible text). Poll
    less frequently than X, higher flag risk.
  - [x] **LinkedIn** — two Notion rows share one extractor: personal profile
    (`ivanklimchuk`, Топ-5) and the prastora.dev company Page (`prastoradev`,
    Мінімальны — same numeric entity, `104646301`, that earlier notes called
    a "showcase page"). Distinguished purely by handle convention, at the
    connector level: a plain handle (`ivanklimchuk`) hits the personal-profile
    Voyager endpoint, a `company:`-prefixed handle (`company:prastoradev`)
    hits the organization one instead — no separate config field needed.
    LinkedIn no longer sets a `JSESSIONID` cookie on an ordinary page load
    (confirmed live, absent from Firefox's jar right after logging in), so
    the extractor mints its own csrf token and sends it as both the
    `JSESSIONID` cookie and the `csrf-token` header — confirmed live that
    LinkedIn's check is a plain double-submit (header must equal cookie),
    not a server-issued token. The personal-profile endpoint
    (`/identity/profiles/{id}/networkinfo`) currently returns a flat `410
    Gone` (confirmed live) — LinkedIn appears to have retired it; the
    organization endpoint (`/organization/companies?q=universalName&...`,
    reading `elements[0].followingInfo.followerCount`) still works. Personal
    profile follower tracking is broken until a replacement endpoint is
    found — likely one of LinkedIn's newer opaque `graphql` queries, not yet
    identified. LinkedIn is the most aggressive platform about detecting and
    rate-limiting automation — treat this as best-effort, poll least
    frequently of all extractors, and don't be surprised if it needs to be
    paused entirely.
  - [x] **Threads** (`@ikbytech`) — turned out simpler than planned: public
    profile pages show the exact follower count with no login needed at all
    (confirmed live, no cookies). Still needs Playwright though — same as
    Instagram, it's a client-rendered React app with no data in the initial
    HTML, so a plain `fetch` sees nothing.
  - [x] **TikTok** (`ikbytech`) — no usable public follower-count API without
    a business partnership. Plan: fetch the public profile page and parse the
    follower count out of the embedded JSON blob TikTok ships with the page
    (`SIGI_STATE` / `__UNIVERSAL_DATA_FOR_REHYDRATION__` depending on which
    version of the page renders). Sends **no** cookies — confirmed live that
    attaching a logged-in Firefox session now trips TikTok's WAF (flat 403,
    or a 200 "Please wait..." JS-challenge page even with just the `_waf*`
    cookies stripped), while a fully anonymous request reliably gets the real
    page. TikTok's bot protection makes this the most likely extractor to
    break silently — budget time to re-check it periodically.

## Phase 2.5: Public-page scraping (no login, no official API)

No auth needed for these, but there's also no stable API — parsing is against
public HTML/embedded JSON, so treat these as similarly fragile to Phase 2.

- [x] **Patreon** (`ikbytech`) — the Cloudflare Managed Challenge that blocked
  a real Playwright *Chromium* browser (headless and headed, with
  `navigator.webdriver` patched) does not block Playwright's *Firefox*
  engine using the same session's cookies (including its `cf_clearance`
  cookie) — confirmed live, reliably, after the account logged into Patreon
  in real Firefox. Not a stealth patch, just matching the browser family
  that actually earned the clearance cookie; Cloudflare's check here appears
  tied to that fingerprint rather than automation detection per se. This
  makes the extractor more fragile than the others (if Cloudflare tightens
  further, there may be no legitimate fallback), and it reads the *creator's
  own dashboard view* of their page (`"N total"` members, only visible
  logged in as that page's owner) rather than a public patron count.
- [x] **Medium** (`@ivanklimchuk` — `@ikbytech` doesn't exist on Medium,
  that was a bad handle guess from testing against the wrong account) —
  Playwright passes Medium's Cloudflare check fine, and the follower count
  is plain DOM text (`"137 followers"`), not an embedded JSON blob as
  originally assumed. No hidden exact-value attribute for larger counts
  though (unlike X/Instagram/Threads) — Medium abbreviates ("83K
  followers"), so this has the same precision tradeoff as YouTube's cookie
  fallback. Follower-count visibility also seems to vary per account (a
  couple of real, established profiles just don't show it) — nothing to
  fix there, that's the account's own display setting or Medium's call.
- [x] **Substack** (`@ikbytech`) — confirmed live: the public page's embedded
  state literally has `subscriber_count: false` for this account, so it
  needs the author's authenticated dashboard session, same as originally
  guessed. Reads `"Total subscribers"` off `/publish/home`. One quirk: that
  page never fires a `domcontentloaded`-style "finished loading" event (some
  long-lived connection keeps it "loading" forever in Chromium's eyes), so
  the extractor navigates with `waitUntil: "commit"` plus a fixed settle
  delay instead of the load-state waits other extractors use.
- **Spotify for Podcasters** (`ikbynews`) — dropped without being built: not
  a platform this project's audience cares about right now. Revisit later if
  that changes (no public stats API; would've needed the creator dashboard
  session, cookie-based).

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
