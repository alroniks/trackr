# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Project community/OSS files: license, contributing guide, code of conduct,
  security policy, issue/PR templates, CI workflow.
- `trackr --version` / `-V` flag.
- Homebrew formula (`packaging/trackr.rb`) and `scripts/release.sh` for
  publishing to the `alroniks/homebrew-apps` tap.

### Changed

- Test files (`*.test.ts`) are no longer compiled into `dist/`.

## [0.1.0] - 2026-07-06

### Added

- Initial CLI: `init`, `fetch`, `report`, `config` commands.
- Local SQLite storage for stat snapshots.
- Config wizard (`trackr init`) with per-platform account setup.
- Extractors: YouTube, Twitter/X, Instagram, Telegram, Threads, Mastodon,
  Bluesky, LinkedIn, TikTok, Patreon, Medium, Substack, Metricool.
- Firefox cookie reader for cookie-based extractors.
- JSON export command.

[Unreleased]: https://github.com/alroniks/trackr/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/alroniks/trackr/releases/tag/v0.1.0
