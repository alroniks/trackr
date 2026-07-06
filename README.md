# Trackr

Trackr — your stats, your machine, your data.

A local-first CLI that snapshots social media stats (followers, views,
engagement) for accounts you own, and stores them locally for trend tracking.
No server, no accounts, no SaaS backend.

## Setup

```
npm install
npm run dev -- init
```

`npm install` should also download a headless Chromium via Playwright's
`postinstall` (needed only for the X/Twitter extractor). If your environment
blocks install scripts, run `npx playwright install chromium` once by hand.

## Usage

```
trackr init      # first-run setup wizard (safe to re-run — adds new platforms, keeps existing ones)
trackr fetch      # run one polling cycle for every configured account
trackr fetch --platform tiktok,youtube      # only fetch specific platform(s)
trackr report      # print latest known values
trackr config      # print the current configuration (accounts, browser, schedule, notify)
```

See [docs/PLAN.md](docs/PLAN.md) for the roadmap and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
for module layout. See [AGENTS.md](AGENTS.md) for conventions and constraints.
