# Launch Post Drafts — Local JobAgent

Ready-to-copy drafts for promoting `sdhbyf2/local-jobagent` **after** cutting a clean GitHub Release (`npm run build:release`) and verifying your `README.md` preview on GitHub.

> Position honestly as a **local-first, review-first tracker** — NOT an auto-spam bot. HN and Reddit reward transparency and zero-telemetry tools.

---

## 1. Hacker News (`Show HN`)

**Title:** `Show HN: Local JobAgent – $0 local-first job tracker with zero-dep IMAP/SMTP and review-first Playwright prefill`

**Body:**
```text
Hi HN — I built Local JobAgent because spreadsheets miss interview/rejection emails and most SaaS trackers either paywall automation or ask for your inbox credentials in the cloud.

What it does (100% local on Node.js 20+, binds to 127.0.0.1:4456):
- Multi-board discovery across zero-key sources (Reed UK, NHS Jobs UK, Remotive, Arbeitnow, Himalayas), Adzuna (global incl. India), custom RSS/Google Alerts, and Greenhouse/Lever/Ashby boards.
- Grounded tailored PDF CVs per vacancy (batch up to 10) with mandatory per-CV SHA-256 approval before Auto-Fill attaches it.
- Review-first Playwright form prefill (incl. Portfolio URL, LinkedIn, GitHub, CTC) — explicitly pauses at CAPTCHAs, sign-ins, and unknown answers.
- Zero-dependency IMAP outcome sync (detects interviews, assessments, rejections, bounces) and SMTP email apply with dry-run preview.
- $0 offline deterministic drafting, or BYO AI (Ollama, Groq, Gemini, OpenRouter, OpenAI, Anthropic) with explicit ALLOW_CLOUD_AI=true opt-in and live /models deprecation warnings.
- Calendar sync (Google Calendar, CalDAV, or live .ics feed) and a lightweight MV3 Chrome clipper.

Repo (MIT): https://github.com/sdhbyf2/local-jobagent

What I'd love feedback on: additional regional board connectors (EU/US/India) and whether packaging a global `npx local-jobagent` launcher with a ~/.local-jobagent data dir would make onboarding smoother.
```

---

## 2. Reddit (`r/selfhosted` & `r/opensource`)

**Title:** `Local JobAgent – $0 self-hosted, local-first job tracker (zero-dep IMAP/SMTP, grounded PDF CVs, Docker or npm)`

**Body:**
```text
I open-sourced **Local JobAgent** (MIT) — a local-first job search tracker that runs on Node.js 20+ (or optional Docker Compose bound to 127.0.0.1:4456) with zero cloud DB and zero telemetry.

Highlights:
- **Zero-dep Gmail/IMAP sync** — automatically flags interviews, assessments, offers, rejections, and bounces from your inbox (read-only dry run supported).
- **Review-first Playwright prefill** — fills contact info, LinkedIn/GitHub/Portfolio URLs, and attaches an approved tailored PDF CV, then stops at CAPTCHAs, logins, and unknown questions.
- **Grounded per-job PDF CVs** — prioritizes verified facts from your profile, generates local PDFs in batches, and requires approval per vacancy before attaching.
- **$0 offline or BYO AI** — runs offline templates by default, or connect Ollama / Groq / Gemini / OpenRouter / OpenAI / Anthropic behind an explicit opt-in flag (`ALLOW_CLOUD_AI=true`).
- **Any profession & region** — UK (Reed/NHS zero-key), India (Adzuna IN + ATS boards + India-only filter), global/remote, blue-collar/trades/care.
- **One-click launchers** — `start-windows.bat`, `start.command`, or `npm ci && npm start`.

GitHub: https://github.com/sdhbyf2/local-jobagent

All personal files (`config/profile.json`, `.env.local`, `cv/`, `local_storage_records/`) stay local and gitignored. Contributions welcome for new board parsers and ATS selectors!
```

---

## 3. LinkedIn

```text
Job searching shouldn't require paying for SaaS trackers or handing inbox credentials to a cloud app.

I built and open-sourced **Local JobAgent** (MIT) — a $0, local-first, review-first job tracker that runs directly on your machine:

• Discovers roles across UK, India & global boards (plus Greenhouse/Lever/Ashby & RSS)
• Generates grounded tailored PDF CVs per job — with mandatory review & approval before attaching
• Prefills forms with Playwright (pauses cleanly at CAPTCHAs & logins — never bypasses them)
• Syncs Gmail/IMAP outcomes (interviews, assessments, rejections, bounces) with zero extra dependencies
• Includes a zero-backend static Portfolio Build Guide so anyone can ship a clean portfolio and plug it straight in

Everything stays on your machine (Node.js 20+, optional Docker Compose, zero telemetry).

Repo: https://github.com/sdhbyf2/local-jobagent

If you're job hunting or know someone who is, feel free to share or drop a star!

#OpenSource #JobSearch #LocalFirst #DeveloperTools #CareerTech
```

---

## 4. X / Twitter

```text
Open-sourced Local JobAgent (MIT) — a $0, local-first job tracker with zero cloud DB & zero telemetry:

- Zero-dep Gmail/IMAP outcome sync
- Grounded per-job PDF CVs + approval gate
- Review-first Playwright prefill (pauses at CAPTCHAs)
- Offline $0 or BYO AI (Ollama/Groq/Gemini/OpenAI/Claude)
- UK, India & global discovery + MV3 clipper

https://github.com/sdhbyf2/local-jobagent
```
