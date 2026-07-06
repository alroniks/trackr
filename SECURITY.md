# Security Policy

## Supported versions

Trackr is pre-1.0 and moving fast. Only the latest published release/`main`
is supported with security fixes — please make sure you're on the latest
version before reporting.

## Reporting a vulnerability

Please **do not** open a public GitHub issue for security vulnerabilities.

Instead, report privately using one of these channels:

- **Preferred:** [GitHub Security Advisories](https://github.com/alroniks/trackr/security/advisories/new)
  ("Report a vulnerability" under the repo's Security tab).
- **Fallback:** email **alroniks@gmail.com** with a description of the issue
  and reproduction steps.

Please include:

- The version/commit you're running.
- Which extractor or command is affected, if applicable.
- Steps to reproduce, and the impact you'd expect (e.g. local data exposure,
  credential leakage, arbitrary code execution).

We'll acknowledge reports within a few days and aim to ship a fix or
mitigation promptly, in proportion to severity. Since this is a
volunteer-maintained hobby project, please be patient — but security reports
do get priority over feature work.

## What counts as a security issue here

Trackr is local-first: it stores account handles, browser cookies/session
data (read from your own browser profile), and scraped stats in a local
SQLite database and config file. Given that, in-scope issues include:

- Anything that could exfiltrate stored cookies, tokens, or config to a
  remote destination (this project has a hard rule against phone-home
  behavior — see [AGENTS.md](AGENTS.md) — so any code path that violates
  that is a security bug, not just a design regression).
- Command/code injection via config values, account handles, or scraped
  page content.
- Path traversal or unsafe file writes (e.g. in the JSON export command).
- Unsafe handling of the local cookie database (e.g. reading more than the
  cookie jar needed, or writing it somewhere insecure).

Out of scope:

- Reports about a tracked platform (YouTube, TikTok, etc.) changing its API
  or blocking requests — that's a functional bug, please file it as a
  regular issue.
- Being rate-limited or temporarily blocked by a platform for scraping your
  own account too aggressively.
