# Trackr

[![CI](https://github.com/alroniks/trackr/actions/workflows/ci.yml/badge.svg)](https://github.com/alroniks/trackr/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%3E%3D22-brightgreen)](package.json)

Trackr — your stats, your machine, your data.

> **Status:** early/pre-1.0 (`0.1.0`). The CLI surface and config format may
> still change between releases.

A local-first CLI that snapshots social media stats (followers, views,
engagement) for accounts you own, and stores them locally for trend tracking.
No server, no accounts, no SaaS backend.

## Install

### Homebrew (macOS)

```
brew tap alroniks/apps
brew install trackr
trackr init
```

The formula doesn't download Playwright's browser builds automatically (see
its `Caveats` output for the exact command) — fetch them once with:

```
"$(brew --prefix trackr)"/libexec/lib/node_modules/trackr/node_modules/.bin/playwright install chromium firefox
```

### From source

```
npm install
npm run dev -- init
```

`npm install` should also download headless Chromium and Firefox builds via
Playwright's `postinstall` (needed for the browser-driven extractors — X/
Twitter, Instagram, Threads, Medium, Substack, and Patreon). If your
environment blocks install scripts, run
`npx playwright install chromium firefox` once by hand.

## Usage

```
trackr init      # first-run setup wizard (safe to re-run — adds new platforms, keeps existing ones)
trackr fetch      # run one polling cycle for every configured account
trackr fetch --platform tiktok,youtube      # only fetch specific platform(s)
trackr report      # print latest known values
trackr export --out data/exports      # write the latest fetch's snapshots to a dated JSON file
trackr config      # print the current configuration (accounts, browser, schedule, notify)
trackr metricool-login      # one-time interactive login for the Metricool extractor
```

See [docs/PLAN.md](docs/PLAN.md) for the roadmap and [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
for module layout. See [AGENTS.md](AGENTS.md) for conventions and constraints.

## Contributing

Contributions are welcome — see [CONTRIBUTING.md](CONTRIBUTING.md) for local
setup, code conventions, and how to add a new platform extractor. Please
also review our [Code of Conduct](CODE_OF_CONDUCT.md).

## Security

Please don't file public issues for security vulnerabilities — see
[SECURITY.md](SECURITY.md) for how to report privately.

## Support this project

If Trackr is useful to you, consider supporting its development via the
Sponsor button on GitHub (see [.github/FUNDING.yml](.github/FUNDING.yml)).

## License

[MIT](LICENSE) © Ivan Klimchuk
