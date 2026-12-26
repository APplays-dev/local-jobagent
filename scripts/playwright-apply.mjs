/**
 * Local JobAgent — https://github.com/sdhbyf2/local-jobagent
 * @author @sdhbyf2
 * @license MIT
 */
import fs from "node:fs";
import path from "node:path";
import {
  BROWSER_PROFILE_DIR,
  getPreferredCvPath,
  loadProfile,
  pickAnswerForQuestion,
} from "./copilot-helpers.mjs";

let activeCtx = null;

async function openContext(chromium) {
  if (activeCtx) {
    try { activeCtx.pages(); return activeCtx; } catch { activeCtx = null; }
  }
  if (!fs.existsSync(BROWSER_PROFILE_DIR)) fs.mkdirSync(BROWSER_PROFILE_DIR, { recursive: true });
  for (const channel of ["chrome", "msedge", undefined]) {
    try {
      const opts = { headless: false, slowMo: 40, viewport: { width: 1360, height: 900 } };
      if (channel) opts.channel = channel;
      const ctx = await chromium.launchPersistentContext(BROWSER_PROFILE_DIR, opts);
      activeCtx = ctx;
      ctx.on("close", () => { if (activeCtx === ctx) activeCtx = null; });
      return ctx;
    } catch {}
  }
  throw new Error("Could not launch Chrome/Chromium via Playwright. Run: npx playwright install chromium");
}

function buildUploadPayload(cvPath, profile) {
  const name = profile?.cv?.uploadFilename || path.basename(cvPath);
  const ext = path.extname(cvPath).toLowerCase();
  return {
    name,
    mimeType: ext === ".pdf" ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    buffer: fs.readFileSync(cvPath),
  };
}

function fieldLabel(el) {
  return Array.from(el.labels || [], label => label.innerText).join(" ").trim()
    || el.getAttribute("aria-label") || el.placeholder || el.name || "Unlabelled field";
}

export async function autofillJobInBrowser(job, { attachment = "none" } = {}) {
  if (!job?.applyUrl) return { ok: false, error: "Job has no apply URL." };
  const profile = loadProfile();
  const cvPath = getPreferredCvPath(job, profile, attachment);
  if (attachment !== "none" && !cvPath) throw new Error("Selected CV is unavailable.");
  const { chromium } = await import("playwright");
  const ctx = await openContext(chromium);
  const page = await ctx.newPage();
  await page.goto(job.applyUrl, { waitUntil: "domcontentloaded", timeout: 25000 });

  // Stop before entering data when the site asks the user to sign in or verify.
  const gate = await page.evaluate(() => ({
    hasCaptcha: Boolean(document.querySelector('.g-recaptcha, .h-captcha, .cf-turnstile, iframe[src*="recaptcha" i], iframe[src*="hcaptcha" i], iframe[src*="turnstile" i]')),
    hasLogin: /\/login|\/checkpoint|\/signin|\/sign-in/i.test(location.href) || Boolean(document.querySelector('input[type="password"]')),
  }));
  if (gate.hasCaptcha || gate.hasLogin) {
    await page.bringToFront();
    return { ok: true, url: page.url(), uploaded: false, filled: 0, filledFields: [], requiredFields: [], submitted: false,
      blockedReason: gate.hasCaptcha ? "Complete the CAPTCHA in Chrome, then fill the form manually." : "Sign in in Chrome, then fill the form manually." };
  }

  let uploaded = false;
  const filledFields = [];

  // Upload CV when available (optional for quick retail/warehouse/trade forms without CV upload)
  if (cvPath) {
    const uploadPayload = buildUploadPayload(cvPath, profile);
    const fileInputs = page.locator('input[type="file"]');
    const fCount = await fileInputs.count().catch(() => 0);
    for (let i = fCount - 1; i >= 0; i--) {
      await fileInputs.nth(i).setInputFiles(uploadPayload).catch(() => {});
      await page.waitForTimeout(1200);
      const has = await fileInputs.nth(i).evaluate((el) => (el.files?.length || 0) > 0).catch(() => false);
      if (has) { uploaded = true; break; }
    }
  }

  const fieldMap = [
    ['input[name*="first" i], input[id*="first" i], input[autocomplete="given-name"]', profile.firstName],
    ['input[name*="last" i], input[id*="last" i], input[autocomplete="family-name"]', profile.lastName],
    ['input[name="name"], input[id*="systemfield_name" i], input[autocomplete="name"]', profile.fullName],
    ['input[type="email"], input[name*="email" i]', profile.email],
    ['input[type="tel"], input[name*="phone" i]', profile.phone],
    ['input[name*="linkedin" i], input[id*="linkedin" i]', profile.links?.linkedin],
    ['input[name*="github" i], input[id*="github" i]', profile.links?.github],
    ['input[name*="portfolio" i], input[name*="website" i]', profile.links?.portfolio],
    ['input[name*="postcode" i], input[id*="postcode" i], input[name*="zip" i]', profile.postcode],
    ['input[name*="city" i], input[id*="city" i], input[id*="town" i]', profile.city],
  ];
  for (const [sel, val] of fieldMap) {
    if (!val || /YOUR_|YOUR FULL NAME|your-handle|example\.com/i.test(String(val))) continue;
    const loc = page.locator(sel).first();
    if ((await loc.count().catch(() => 0)) > 0 && (await loc.isVisible().catch(() => false))) {
      const cur = await loc.inputValue().catch(() => "");
      if (!cur.trim() && await loc.isEditable().catch(() => false)) {
        if (await loc.fill(String(val)).then(() => true).catch(() => false)) filledFields.push(await loc.evaluate(fieldLabel));
      }
    }
  }

  // Fill recognised questions from verified profile answers.
  const answerFields = page.locator('textarea, input[type="text"], input[type="number"], input:not([type])');
  const tCount = await answerFields.count().catch(() => 0);
  for (let i = 0; i < tCount; i++) {
    const ta = answerFields.nth(i);
    if (!(await ta.isVisible().catch(() => false)) || !(await ta.isEditable().catch(() => false))) continue;
    const cur = await ta.inputValue().catch(() => "");
    if (cur.trim()) continue;
    const label = await ta.evaluate(fieldLabel).catch(() => "");
    const ans = pickAnswerForQuestion(label, job, profile);
    if (ans && !/^write a /i.test(ans) && await ta.fill(ans).then(() => true).catch(() => false)) filledFields.push(label);
  }

  const requiredFields = await page.locator("input:required, select:required, textarea:required, [aria-required=true]").evaluateAll((fields) => fields
    .filter(el => !el.disabled && el.getClientRects().length && (el.validity ? !el.validity.valid || (el.getAttribute("aria-required") === "true" && !el.value) : !el.value))
    .map(el => Array.from(el.labels || [], label => label.innerText).join(" ").trim() || el.getAttribute("aria-label") || el.name || "Unlabelled required field"));
  await page.bringToFront();
  return { ok: true, url: page.url(), uploaded, filled: filledFields.length, filledFields, requiredFields: [...new Set(requiredFields)], submitted: false };
}
