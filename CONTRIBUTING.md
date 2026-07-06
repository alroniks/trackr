# Contributing to Trackr

Thanks for considering a contribution! Trackr is a small, local-first CLI —
contributions that keep it that way (no telemetry, no hosted backend, no
scope creep into scraping other people's accounts) are especially welcome.

Before diving in, please read [AGENTS.md](AGENTS.md) — it documents the
project's core principles, per-platform extractor design decisions, and the
things we deliberately don't do. Those constraints apply to human
contributors just as much as to AI coding agents.

## Getting started

```
git clone https://github.com/alroniks/trackr.git
cd trackr
npm install
npm run dev -- init
```

`npm install` runs Playwright's `postinstall` to fetch a headless Chromium
and Firefox (needed for the browser-driven extractors — X/Twitter,
Instagram, Threads, Medium, Substack, Patreon). If your environment blocks
install scripts, run `npx playwright install chromium firefox` once by hand.

## Development workflow

- `npm run dev -- <command>` — run the CLI from source via `tsx` (no build
  step needed while iterating)
- `npm run build` — type-check and compile to `dist/`
- `npm test` — run the `vitest` suite

Run both `npm run build` and `npm test` before opening a pull request —
`tsconfig.json` has `strict` enabled, so the build itself catches a lot of
issues.

## Code conventions

- Named exports only — no default exports.
- Every platform extractor is its own class implementing the `Extractor`
  interface in `src/extractors/types.ts`, with no shared mutable state
  between extractors. When a platform's endpoints change (they will), the
  fix should stay contained to one file.
- Route network calls through the shared `fetchWithRetry` helper rather than
  calling `fetch` directly, so rate-limiting/backoff logic lives in one
  place. The Playwright-driven extractors are the documented exception,
  since they necessarily use the browser's own networking.
- Prefer small, pure functions for anything touching stored data, so tests
  don't need a live SQLite database or a real browser.
- Extractors that hit real network endpoints should have their HTTP layer
  mockable (inject `fetch` or a client — don't call it directly inline) so
  they're testable without live credentials.

## Adding a new platform extractor

1. Add the platform to `PlatformSchema` in `src/config/schema.ts`.
2. Implement the `Extractor` interface in `src/extractors/<platform>.ts`.
   Prefer, in order: an official free API, a no-auth public page/endpoint,
   then a cookie-based session read — only reach for Playwright if a plain
   HTTP request structurally can't work (see AGENTS.md for why several
   extractors need it).
3. Wire it into the wizard (`src/wizard/init.ts`) and the platform config
   (`src/config/platforms.ts`).
4. Document any non-obvious scraping decisions inline, the way the existing
   extractors do — future maintainers (and future you) will need that
   context when the platform inevitably changes its markup or API.

## Reporting bugs / requesting features

Please use the GitHub issue templates — they ask for the platform, Node
version, and repro steps up front, which saves a round-trip. For
extractor-specific bugs ("X stopped returning follower counts"), include
whether it's a plain-HTTP, cookie-based, or Playwright-driven extractor per
AGENTS.md, since the fix path differs a lot between those tiers.

## Reporting security issues

Do not open a public issue for security vulnerabilities (e.g. anything that
could leak cookies, tokens, or local data). See [SECURITY.md](SECURITY.md)
instead.

## Pull requests

- Keep PRs focused — one extractor fix/feature per PR is easier to review
  and revert than a bundle of unrelated changes.
- Write commit messages that explain *why*, not just *what* (see `git log`
  for the existing style).
- Small, incremental PRs are preferred over large rewrites, especially for
  extractor code that's inherently fragile against upstream changes.

## License

By contributing, you agree that your contributions will be licensed under
the project's [MIT License](LICENSE).
