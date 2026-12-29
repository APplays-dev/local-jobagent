# Using an AI Agent to Customize This Repo

This repository includes [`AGENTS.md`](./AGENTS.md) so AI coding agents (**Antigravity**, **Cursor**, **Claude Code**, **Codex**, **Windsurf**, **VS Code Copilot**) automatically understand the project structure, privacy rules, and how to modify it safely for **your** profession.

## Set up your coding agent

Clone the repository, open the local folder in the tool, and run npm ci followed by npm run doctor. If you downloaded a ZIP, open its extracted folder. Run npm start to use the dashboard.

| Tool | Project instructions |
| --- | --- |
| Codex | Run from the repository root. Read AGENTS.md. |
| Claude Code | Start Claude Code in the repository root. CLAUDE.md imports AGENTS.md. |
| Google Antigravity | Open this folder as a workspace. The always-on rule in .agents/rules points to AGENTS.md. |
| VS Code with GitHub Copilot | Open the folder in VS Code and use Copilot Chat or Agent mode. Read .github/copilot-instructions.md. |
| Cursor | Open the project in Cursor. The workspace rule in .cursor/rules points to AGENTS.md. |
| Other tools | Ask the tool to read AGENTS.md and this guide before making changes. |

The editor chooses its own model. These files give coding agents project instructions. They do not grant access to a job board or configure the model used by the dashboard. Keep real profile details, credentials and CVs in the local app. Use synthetic details if a cloud agent needs an example.

## Choose a model for drafting

- Offline drafts and review-first Playwright workflows work without a model or API key.
- Local Ollama: install Ollama, pull a text model with Ollama CLI, then start the local service. Set OLLAMA_URL=http://127.0.0.1:11434 and OLLAMA_MODEL to the installed tag in .env.local. Disable Ollama cloud features if you want offline-only operation. Restart JobAgent and select Settings > Refresh Models > Test AI Routing. Use different fast and strong tags in Settings if both are installed.
- Cloud: OpenAI, Anthropic, OpenRouter, Groq and Gemini have provider adapters for compatible text-generation models. Set the provider key and model ID in .env.local. Use Refresh Models and Test AI Routing for your account. Set ALLOW_CLOUD_AI=true only if you want to send job excerpts and relevant profile facts to configured cloud services. A listed model can still reject a request because of permissions, endpoint support or rate limits.
- For a compatible gateway, set OPENAI_BASE_URL and OPENAI_MODEL. Add OPENAI_API_KEY if the gateway requires one. A loopback gateway works with cloud drafting off. For a remote gateway, use HTTPS and opt in to cloud drafting. Configured providers can fall back to one another when cloud drafting is allowed. Models select verified fact IDs only. JobAgent renders the original facts and leaves unconfirmed screening answers empty. Browser submission never delegates decisions to a model.

See [job board support](./JOB_BOARD_SUPPORT.md) for Indeed, Naukri, Greenhouse, Ashby and other boards.

## Find roles and apply

1. Set target roles, search keywords, location, work authorisation, notice period, verified experience and the approved CV in My Profile. Put repeat questions with confirmed answers into Approved Screening Answers as an object keyed by the exact question label.
2. Run Discovery. Open a result directly in your browser, or use Auto-Fill to enter verified answers and attach an approved PDF on compatible forms. You review the result, handle any CAPTCHA or unsupported field, and submit in the browser. The extension opens an Add Job form where you review a captured listing before saving.
3. In **Ready Queue**, shortlist up to 10 jobs and generate CVs from confirmed details in **My Profile**. Job descriptions guide the order of experience bullets. The PDF content comes from your profile. Open and review the separate local PDF for each job, then click **Approve CV**. Generating a new version resets approval for that job.
4. For an employer site where you have permission to automate, put its exact HTTPS origin in `AUTO_APPLY_ORIGINS` in `.env.local` and restart. Confirm **Auto-Apply** for each role. JobAgent checks the approved PDF and sends it only through a supported form with a clear CV upload field. Unknown required answers, login, CAPTCHA and unsupported forms require you to finish in Chrome. Check with the employer before retrying if confirmation is missing.

## Step 2: Copy-Paste Prompts

### A. Initial Personalization — White-Collar or Remote (Start Here)
```text
Read AGENTS.md and README.md first. Help me configure this repo for my job search:
- My target role(s): [e.g. Financial Analyst, Product Designer, Nurse, Operations Lead]
- Location / work mode: [e.g. London Hybrid / Remote UK / Remote US]
- Keywords to include: [e.g. SQL, budgeting, forecasting]
- Keywords to exclude: [e.g. Intern, Unpaid, Director]
- My CV file in cv/: [filename.pdf]
- Work authorization / notice period / salary expectation: [your details]

Update config/profile.json with my answers (ask me before guessing any fact),
help me create .env.local without printing any password, and run npm test + syntax checks.
```

### A2. Initial Personalization — Blue-Collar, Trades, Retail, Hospitality & Care
```text
Read AGENTS.md and README.md first. Configure this repo for local / shift-based jobs:
- Target role(s): [e.g. Forklift Driver, Warehouse Operative, Electrician, Barista, Care Assistant]
- City / location: [e.g. Birmingham, UK]
- Keywords: [e.g. forklift, counterbalance, warehouse, picking, packing, shifts]
- Licences / certifications: [e.g. CSCS Green Card, Forklift Licence, Full UK Driving Licence, DBS, Food Hygiene]
- Availability / shifts: [e.g. Days, nights, weekends, immediate start]
- Hourly pay / right to work: [e.g. £14.50/hr, full right to work]
- Optional RSS / Google Alerts feeds for local ads: [URLs if any]

Update config/profile.json (never guess facts or leave placeholder text),
explain optional ADZUNA_APP_ID / REED_API_KEY in .env.local, and run npm test.
```

### B. Add New Job Boards, ATS Feeds, or Local RSS
```text
Read AGENTS.md. Add [Job Board Name, e.g. a local trade board / Greenhouse slug / RSS feed]
to scripts/discover.mjs (or config/profile.json rssFeeds / atsBoards) using my
keywords and location. Deduplicate by company + title, keep zero hardcoded role names,
preserve round-robin balancing across sources, and add a unit test in tests/starter.test.mjs.
```

### C. Improve Playwright Autofill for a Specific Portal
```text
Read AGENTS.md. Improve Playwright prefill for [ATS / portal URL] using confirmed
profile answers. Keep CAPTCHA, login, and unknown required answers for manual
completion. Preserve per-job PDF approval and submission safeguards. Test on
synthetic forms without sending real applications.
```

### D. Customize Outcome Tracking or Gmail Sync
```text
Read AGENTS.md. Update scripts/gmail-sync.mjs and scripts/server.mjs to:
- [e.g. connect to a compatible password-based IMAP provider]
- [e.g. add a new status "Withdrawn" or "Final Round"]
- [e.g. flag "Awaiting Response" roles older than 7 days for follow-up]
Keep the desktop table and mobile card layout responsive and verify with node --check.
```

### E. Build a Separate Portfolio Website (No Chatbot)
```text
Read PORTFOLIO_BUILD_GUIDE.md and config/portfolio.template.json.
In a NEW folder outside this repo called my-portfolio, build a fast, static,
light-editorial personal portfolio website (NO chatbot, NO backend, NO 3D scene)
tailored to my profession using my real details, then verify desktop and mobile.
```

## Before starting an application

Ask for confirmed work history, education, target roles and cities, current and expected CTC where relevant, work authorisation, notice period, and the approved CV path. Save these details to the ignored local profile and leave unknown answers empty. In India, enable the India-only setting and verify eligibility on the original posting. Let the applicant approve auto-apply per job, or review and submit manually in the portal. Read README.md for the connector status and setup commands.

## Safety Checklist When Working With an Agent
- Never paste your Gmail App Password or API keys directly into chat — type them into `.env.local` yourself.
- Confirm `.env.local`, `config/ai-preferences.json`, `cv/`, and `local_storage_records/` stay git-ignored before pushing any fork to GitHub.
- After adding or changing any AI API key, open **Settings → Refresh Models** (loads live models available to your key) and **Test AI Routing** to catch retired (`HTTP 404`) or rate-limited (`HTTP 429`) models immediately.
- Always review answers the agent plans to submit on real job portals or recruiter emails.
- Working with **no paid AI plan**, on **mobile**, or hit a free-tier usage limit (`429`)? See [`MOBILE_AND_FREE_AI_GUIDE.md`](./MOBILE_AND_FREE_AI_GUIDE.md).
