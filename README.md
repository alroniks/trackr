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

## Usage

```
trackr init      # first-run setup wizard
trackr fetch      # run one polling cycle
trackr report      # print latest known values
```

See [docs/PLAN.md](docs/PLAN.md) for the roadmap and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
for module layout. See [AGENTS.md](AGENTS.md) for conventions and constraints.
