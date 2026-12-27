# Security Policy

**Local JobAgent** is designed to run privately on your own machine with zero cloud database and zero telemetry.

## Security Model
- **Loopback access:** Use http://127.0.0.1:4456. The Docker configuration maps the port to host loopback. Use an authenticated tunnel for access from another device.
- **Secrets stay server-side:** `.env.local`, App Passwords, and AI API keys are read strictly inside Node.js (`scripts/`) and never returned to the browser.
- **Gitignored private data:** `.env.local`, `config/profile.json`, `config/ai-preferences.json`, `cv/`, and `local_storage_records/` (including cookies in `browser_profile/`, tracker data, and tailored PDFs) are excluded via `.gitignore`.
- **Job capture:** The extension and bookmarklet open a local preview for review. The write API accepts JSON and rejects cross-origin browser requests.
- **Browser submissions:** Auto-Apply requires an approved HTTPS employer origin and per-role confirmation. Unsupported forms, missing required answers, login and verification are handed to the applicant. An uncertain submission is recorded to prevent an automatic retry.
- **Verified facts:** Drafting models return fact IDs. Candidate claims are rendered from the local profile in their original context. Unknown answers stay blank.
- **Web destinations:** Job links are restricted to HTTP(S). Automated browser entry requires public HTTPS. Custom RSS fetches use bounded HTTPS responses and re-check public destinations at redirects. The dashboard disables framing and uses a nonce-based script policy.

## Reporting a Vulnerability
Please **do not** open a public issue containing credentials, personal data, or live exploit details.
Instead, use GitHub's **Private Vulnerability Reporting** on `sdhbyf2/local-jobagent` (`Security → Report a vulnerability`), or open a minimal issue asking the maintainer for a private contact channel.

## Supported Versions
Security fixes are shipped on the latest public release.
