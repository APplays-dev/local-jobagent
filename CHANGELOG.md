# Changelog

Notable changes to **Local JobAgent**. Dates are in UTC (`YYYY-MM-DD`).

## [v1.4.12] - 2026-12-30

### Added
- **Portable JSON tracker backup & preview-first import** (`GET /api/backup`, `POST /api/import`, Settings UI) with strict field allowlisting, `10 MiB` cap, strict tracker loading, and duplicate detection (#30) — thanks **@Enrilefty**!
- **Dashboard port probe in `doctor`** warning (without failing) when `127.0.0.1:<port>` is already in use, with `--port 4457` / `JOB_COPILOT_PORT=4457` guidance (#10) — thanks **@Fr0styBox**!

### Tests
- Deterministic fixed-clock `daysSince()` boundary & offset tests, `normalizeCompany()` suffix checks, and `APPLIED_STATUSES` coverage (#11) — thanks **@CalibratedGhosts**!
- Offline calendar sync helper tests covering terminal vs. action statuses, 6-day follow-up boundary, offsets, and Google consent URL scope/redirects (#29) — thanks **@Michelle632**!
- Offline discovery tests for `isIndiaEligible()`, `extractUkCity()`, `isUkSearch()`, and `slugifyQuery()` (#31) — thanks **@Michelle632**!

### Maintenance
- Updated CI GitHub Actions (`actions/checkout@v7`, `actions/setup-node@v7`) via Dependabot (#9).
- Opened follow-up issues for OAuth `state` parameter support (#32) and `Remote (Worldwide)` parsing (#33).

## [v1.4.11] - 2026-12-30
- Safe global/`npx` data directory (`JOBAGENT_DATA_DIR`, `--data-dir`, automatic `~/.local-jobagent` when installed inside `node_modules`) (#2).
- Added `CODE_OF_CONDUCT.md`, `.github/pull_request_template.md`, `.github/dependabot.yml`, expanded `CONTRIBUTING.md`, and `package.json` metadata (#2).

## [v1.4.10] - 2026-12-29
- Rebuilt `README.md` with 30-second Quick Start, Mermaid workflow diagram, review-first safety overview, side-by-side screenshots, Docs Hub, and Roadmap.
- Added `scripts/cli.mjs` (`bin` entry), `start-windows.bat`, `start.command`, `scripts/build-release.mjs`, dismissible in-app star prompt, and portfolio URL label matching.
- Updated `PORTFOLIO_BUILD_GUIDE.md` branding and anonymized test fixture.

## [v1.4.9] - 2026-12-29
- Attach approved tailored PDF CVs during review-first `Auto-Fill`.

## [v1.4.8] - 2026-12-29
- Hardened job connectors and public privacy checks.

## [v1.4.7] - 2026-12-29
- Kept tailored CV content grounded strictly in verified profile facts.
