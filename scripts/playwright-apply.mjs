import fs from "node:fs";
import path from "node:path";
import { BROWSER_PROFILE_DIR, getPreferredCvPath, loadProfile, pickAnswerForQuestion } from "./copilot-helpers.mjs";
import { webUrl, publicAddresses } from "./web-safety.mjs";

let contextPromise;
function openContext(chromium) {
  if (!contextPromise) contextPromise = (async () => {
    fs.mkdirSync(BROWSER_PROFILE_DIR, { recursive: true, mode: 0o700 });
    for (const channel of ["chrome", "msedge", undefined]) {
      try {
        const context = await chromium.launchPersistentContext(BROWSER_PROFILE_DIR, {
          channel, headless:false, serviceWorkers:"block", viewport:{width:1360,height:900},
        });
        context.once("close", () => { contextPromise = undefined; });
        return context;
      } catch {}
    }
    throw new Error("Install Chrome or run npx playwright install chromium.");
  })().catch(error => { contextPromise = undefined; throw error; });
  return contextPromise;
}

export function approvedApplyOrigins(env = process.env) {
  return [...new Set(String(env.AUTO_APPLY_ORIGINS || "").split(",").map(value => webUrl(value.trim(),{httpsOnly:true})).filter(url =>
    url && !url.port && url.pathname === "/" && !url.search && !url.hash && !/(?:^|\.)(?:linkedin\.com|indeed\.[a-z.]+|naukri\.com|foundit\.in|shine\.com|apna\.co|internshala\.com)$/i.test(url.hostname),
  ).map(url => url.origin))];
}

function labelFor(el) {
  return Array.from(el.labels || [], label => label.innerText).join(" ").trim()
    || el.getAttribute("aria-label") || el.placeholder || el.name || "Unlabelled field";
}

async function inspectPage(page) {
  return page.evaluate(() => ({
    challenge: Boolean(document.querySelector('.g-recaptcha,.h-captcha,.cf-turnstile,[data-sitekey],iframe[src*="recaptcha" i],iframe[src*="hcaptcha" i],iframe[src*="turnstile" i],input[autocomplete="one-time-code"]'))
      || /verify (?:that )?you are (?:a )?human|checking your browser|security verification/i.test((document.body?.innerText || "").slice(0,4500)),
    login: /\/(?:login|sign-in|signin|checkpoint)(?:[/?#]|$)/i.test(location.href)
      || Boolean(document.querySelector('input[type="password"]')),
  }));
}

function applicationValue(label, field, profile, job, autoSubmit) {
  const key = String(field).toLowerCase().replace(/[^a-z0-9]+/g,"");
  const normalize = value => value.toLowerCase().trim().replace(/\s*\*$/,"").replace(/\s+/g," ");
  const text = normalize(label);
  if (["firstname","first","givenname"].includes(key) || /^(?:first|given) name$/.test(text)) return profile.firstName;
  if (["lastname","last","familyname","surname"].includes(key) || /^(?:last|family) name$|^surname$/.test(text)) return profile.lastName;
  if (["name","fullname"].includes(key) || /^(?:full|legal) name$/.test(text)) return profile.fullName;
  if (["email","emailaddress","confirmemail"].includes(key) || /^(?:confirm )?e-?mail(?: address)?$/.test(text)) return profile.email;
  if (["phone","telephone","phonenumber","mobile","mobilenumber"].includes(key) || /^(?:phone|telephone|mobile)(?: number)?$/.test(text)) return profile.phone;
  if (["city","town"].includes(key) || /^(?:city|town|current city)$/.test(text)) return profile.city;
  if (["zip","zipcode","postcode","postalcode"].includes(key) || /^(?:zip(?: code)?|postal code|postcode)$/.test(text)) return profile.postcode;
  if (["linkedin","linkedinurl","linkedinprofile"].includes(key)) return profile.links?.linkedin;
  if (["github","githuburl","githubprofile"].includes(key)) return profile.links?.github;
  if (["portfolio","portfoliourl","website"].includes(key)) return profile.links?.portfolio;
  const exact = Object.entries(profile.answers?.screening || {}).find(([question]) => normalize(question) === text)?.[1];
  if (typeof exact === "string" && exact.trim()) return exact;
  if (autoSubmit && !/^(?:current ctc|expected ctc|notice period|what is your notice period\?)$/.test(text)) return "";
  return pickAnswerForQuestion(label, job, profile);
}

export async function autofillJobInBrowser(job, { attachment = "none", autoSubmit = false, beforeSubmit } = {}) {
  const url = webUrl(job?.applyUrl,{httpsOnly:true});
  if (!url || url.port) throw new Error("Use a public HTTPS application URL, or open the job manually.");
  await publicAddresses(url.hostname);
  const profile = loadProfile();
  const cvPath = getPreferredCvPath(job,profile,attachment);
  if (attachment !== "none" && !cvPath) throw new Error("Selected CV is unavailable.");
  const { chromium } = await import("playwright");
  const context = await openContext(chromium);
  const page = await context.newPage();
  const result = { ok:true, url:url.href, uploaded:false, filled:0, filledFields:[], requiredFields:[], submitted:false, attempted:false };
  const pause = async message => {
    result.blockedReason = message;
    await page.bringToFront().catch(() => {});
    return result;
  };
  let allowedPost = "";
  const guard = async route => {
    const request = route.request();
    const destination = webUrl(request.url(),{httpsOnly:true});
    const top = request.isNavigationRequest() && request.frame() === page.mainFrame();
    if (top && (!destination || destination.origin !== url.origin)) return route.abort();
    if (!["GET","HEAD","OPTIONS"].includes(request.method())) {
      if (!top || request.method() !== "POST" || request.url() !== allowedPost) return route.abort();
      allowedPost = "";
    }
    return route.fallback();
  };
  await page.route("**/*",guard);
  try {
    try { await page.goto(url.href,{waitUntil:"domcontentloaded",timeout:25000}); }
    catch { return pause("This URL redirected, timed out, or needs a manual browser visit. Use the link in the queue."); }
    const gate = await inspectPage(page);
    if (gate.challenge || gate.login) return pause("Complete sign-in or verification in Chrome, then continue manually.");

    const candidates = await page.locator("form").filter({ has:page.locator("input:visible, textarea:visible, select:visible") }).all();
    const forms = [];
    for (const form of candidates) {
      if (!(await form.isVisible())) continue;
      const hasEmail = await form.locator('input[type="email"], input[autocomplete="email"], input[name="email" i]').count();
      if (hasEmail) forms.push(form);
    }
    if (forms.length !== 1) return pause("Open the actual application form and review it in Chrome.");
    const form = forms[0];
    const filledNames = new Set();
    const fields = await form.locator('textarea, input:not([type]), input:is([type="text"],[type="email"],[type="tel"],[type="url"],[type="number"])').all();
    for (const field of fields) {
      if (!(await field.isVisible()) || !(await field.isEditable()) || (await field.inputValue()).trim()) continue;
      const label = await field.evaluate(labelFor);
      const name = await field.getAttribute("name") || "";
      const value = applicationValue(label,name,profile,job,autoSubmit);
      if (!value || /^(?:write a |describe |YOUR_|YOUR FULL NAME)|your-handle|@example\.(?:com|org|net)$/i.test(value)) continue;
      if (await field.fill(String(value),{timeout:2500}).then(() => true).catch(() => false)) {
        result.filledFields.push(label);
        filledNames.add(name);
      }
    }
    result.filled = result.filledFields.length;

    const fileInputs = await form.locator('input[type="file"]').all();
    if (cvPath && fileInputs.length === 1) {
      const input = fileInputs[0];
      const label = await input.evaluate(labelFor);
      const info = fs.statSync(cvPath);
      if (/\b(?:cv|resume|résumé)\b/i.test(label) && info.size <= 12*1024*1024) {
        await input.setInputFiles({ name:path.basename(cvPath),mimeType:cvPath.toLowerCase().endsWith(".pdf")
          ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document",buffer:fs.readFileSync(cvPath) },{timeout:2500});
        result.uploaded = true;
      }
    }

    const controls = await form.evaluate((node, known) => {
      const fields = Array.from(node.elements);
      const manual = fields.filter(el => !el.disabled && (el.required || el.getAttribute("aria-required") === "true")
        && (el.type === "checkbox" || el.type === "radio" || el.type === "select-one" || !el.validity?.valid
          || (el.type !== "file" && !known.includes(el.name))));
      const extras = Array.from(node.querySelectorAll('[aria-required="true"], [contenteditable="true"]')).filter(el =>
        !fields.includes(el) && el.getClientRects().length > 0);
      return [...manual,...extras].map(el => Array.from(el.labels || [],label => label.innerText).join(" ").trim()
        || el.getAttribute("aria-label") || el.name || "Unlabelled required field");
    },[...filledNames]);
    result.requiredFields = [...new Set(controls)];
    if (!autoSubmit) return pause("Review and submit in Chrome.");
    if (result.requiredFields.length) return pause("Complete the listed fields and submit in Chrome.");
    if (fileInputs.length && !result.uploaded) return pause("Check the CV upload field and attach your CV manually.");
    if (!(await form.locator('input[type="email"], input[autocomplete="email"], input[name="email" i]').count()) || result.filled < 2) {
      return pause("Review the candidate details and submit in Chrome.");
    }
    const updatedGate = await inspectPage(page);
    if (updatedGate.challenge || updatedGate.login) return pause("Complete sign-in or verification in Chrome.");

    const buttons = await form.locator('button[type="submit"]:visible, input[type="submit"]:visible').all();
    const button = buttons[0];
    if (buttons.length !== 1 || !(await button.isEnabled())) return pause("Review the portal’s submission step in Chrome.");
    const contextIsApplication = await page.getByRole("heading",{name:/\b(?:job application|apply for|apply to|application form)\b/i}).count();
    const buttonLabel = await button.evaluate(el => (el.innerText || el.value || el.getAttribute("aria-label") || "").trim());
    if (!/^(?:submit application|apply(?: now)?)$/i.test(buttonLabel) && !(contextIsApplication && /^submit$/i.test(buttonLabel))) {
      return pause("This page does not clearly identify an application submission. Review it in Chrome.");
    }
    const target = await button.evaluate(el => {
      const form = el.form;
      return form && form.method.toLowerCase() === "post" && (!form.target || form.target === "_self")
        && !el.hasAttribute("formaction") && !el.hasAttribute("formmethod") && !el.hasAttribute("formtarget")
        && !form.noValidate && !el.formNoValidate && form.checkValidity() ? form.action : "";
    });
    const action = webUrl(target,{httpsOnly:true});
    if (!action || action.origin !== url.origin || !approvedApplyOrigins().includes(action.origin)) {
      return pause("This form is outside the approved auto-apply destinations. Review it in Chrome.");
    }
    if (!beforeSubmit?.()) return pause("A prior attempt is on record. Check the employer before trying again.");
    result.attempted = true;
    allowedPost = action.href;
    const receipt = page.waitForResponse(response => response.request().method() === "POST"
      && response.url() === action.href && response.request().isNavigationRequest() && response.status() < 400,{timeout:12000}).catch(() => null);
    await button.click({timeout:5000}).catch(() => {});
    if (await receipt) {
      result.submitted = await page.getByText(/application (?:has been |was |successfully )?(?:received|submitted)|thank you for (?:your application|applying)/i)
        .first().waitFor({state:"visible",timeout:7000}).then(() => true).catch(() => false);
    }
    return pause(result.submitted ? "Employer confirmation received." : "Submission was not confirmed. Check Chrome before trying again.");
  } finally {
    await page.unroute("**/*",guard).catch(() => {});
  }
}
