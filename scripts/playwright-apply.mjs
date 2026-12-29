import fs from "node:fs";
import { createHash } from "node:crypto";
import { BROWSER_PROFILE_DIR, loadProfile, pickAnswerForQuestion } from "./copilot-helpers.mjs";
import { webUrl, publicAddresses } from "./web-safety.mjs";
import { hostedApplication, isAshbyFormRead, manualJobBoard } from "./portal-policy.mjs";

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
    url && !url.port && url.pathname === "/" && !url.search && !url.hash && !manualJobBoard(url.href) && !hostedApplication(url.href),
  ).map(url => url.origin))];
}

function labelFor(el) {
  const direct = Array.from(el.labels || [], label => label.textContent.trim()).join(" ").trim();
  const described = (el.getAttribute("aria-labelledby") || "").split(/\s+/).map(id => el.ownerDocument.getElementById(id)?.textContent.trim()).filter(Boolean).join(" ");
  return direct || described || el.getAttribute("aria-label") || el.closest("fieldset")?.querySelector("legend")?.textContent.trim() || el.placeholder || el.name || el.id || "";
}

async function inspectPage(page) {
  return page.evaluate(() => ({
    challenge: Boolean(document.querySelector('.g-recaptcha,.h-captcha,.cf-turnstile,[data-sitekey],iframe[src*="recaptcha" i],iframe[src*="hcaptcha" i],iframe[src*="turnstile" i],input[autocomplete="one-time-code"]'))
      || /verify (?:that )?you are (?:a )?human|checking your browser|security verification/i.test((document.body?.innerText || "").slice(0,4500)),
    login: /\/(?:login|sign-in|signin|checkpoint)(?:[/?#]|$)/i.test(location.href)
      || Boolean(document.querySelector('input[type="password"]')),
  }));
}

export function applicationValue(label, field, profile, job) {
  const key = String(field).toLowerCase().replace(/[^a-z0-9]+/g,"");
  const normalize = value => value.toLowerCase().trim().replace(/\s*\*$/,"").replace(/\s+/g," ");
  const text = normalize(label);
  if (["firstname","first","givenname"].includes(key) || /^(?:first|given) name$/.test(text)) return profile.firstName;
  if (["lastname","last","familyname","surname"].includes(key) || /^(?:last|family) name$|^surname$/.test(text)) return profile.lastName;
  if (["name","fullname","systemfieldname"].includes(key) || /^(?:full|legal) name$/.test(text)) return profile.fullName;
  if (["email","emailaddress","confirmemail","systemfieldemail"].includes(key) || /^(?:confirm )?e-?mail(?: address)?$/.test(text)) return profile.email;
  if (["phone","telephone","phonenumber","mobile","mobilenumber"].includes(key) || /^(?:phone|telephone|mobile)(?: number)?$/.test(text)) return profile.phone;
  if (["city","town"].includes(key) || /^(?:city|town|current city)$/.test(text)) return profile.city;
  if (["zip","zipcode","postcode","postalcode"].includes(key) || /^(?:zip(?: code)?|postal code|postcode)$/.test(text)) return profile.postcode;
  if (["linkedin","linkedinurl","linkedinprofile"].includes(key) || /^linkedin(?: profile| url| profile url)?$/.test(text)) return webUrl(profile.links?.linkedin)?.href;
  if (/^(?:country|country of residence|current country of residence|what is your current country of residence\??|please choose the country in which you are located\.?)$/.test(text)) return profile.country;
  if (["github","githuburl","githubprofile"].includes(key) || /^github(?: profile| url)?$/.test(text)) return webUrl(profile.links?.github)?.href;
  if (["portfolio","portfoliourl","website","personalwebsite"].includes(key) || /^(?:portfolio|personal\s+website|website|portfolio\s*(?:\/|or)\s*website)(?:\s+(?:url|link))?$/.test(text)) return webUrl(profile.links?.portfolio)?.href;
  const exact = Object.entries(profile.answers?.screening || {}).find(([question]) => normalize(question) === text)?.[1];
  if (typeof exact === "string" && exact.trim()) return exact;
  if (!/^(?:current ctc|expected ctc|notice period|what is your notice period\?)$/.test(text)) return "";
  return pickAnswerForQuestion(label, job, profile);
}

export async function autofillJobInBrowser(job, { approvedCv, autoSubmit = false, beforeAttach, beforeSubmit } = {}) {
  const portal = hostedApplication(job?.applyUrl);
  const url = portal?.url || webUrl(job?.applyUrl,{httpsOnly:true});
  if (!url || url.port) throw new Error("Use a public HTTPS application URL, or open the job manually.");
  if (manualJobBoard(url.href)) throw new Error("Use this job board directly. JobAgent keeps the listing and drafts locally.");
  await publicAddresses(url.hostname);
  const profile = loadProfile();
  if (autoSubmit && (portal || !approvedCv)) throw new Error("Auto-Apply requires a supported form and an approved CV.");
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
  let preparingHostedPage = Boolean(portal);
  const guard = async route => {
    const request = route.request();
    const destination = webUrl(request.url(),{httpsOnly:true});
    const top = request.isNavigationRequest() && request.frame() === page.mainFrame();
    if (top && (!destination || destination.origin !== url.origin)) return route.abort();
    if (portal && !preparingHostedPage) return route.abort();
    if (!["GET","HEAD","OPTIONS"].includes(request.method())) {
      if (portal?.kind === "ashby" && preparingHostedPage && !top) {
        let payload;
        try { payload = request.postDataJSON(); } catch {}
        if (isAshbyFormRead(destination,request.method(),payload)) return route.fallback();
      }
      if (!top || request.method() !== "POST" || request.url() !== allowedPost
        || !/^multipart\/form-data;\s*boundary=/i.test(request.headers()["content-type"] || "")) return route.abort();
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

    const email = 'input[type="email"], input[autocomplete="email"], input[name="email" i], input[id="email"]';
    const candidates = page.locator(portal?.kind === "ashby" ? '#form[role="tabpanel"]' : portal?.kind === "greenhouse" ? 'form#application-form' : "form").filter({has:page.locator(email)});
    if (portal) await candidates.first().waitFor({state:"visible",timeout:9000}).catch(()=>{});
    const forms = [];
    for (const candidate of await candidates.all()) if (await candidate.isVisible()) forms.push(candidate);
    if (forms.length !== 1) return pause("Open the actual application form and review it in Chrome.");
    const form = forms[0];
    const hydratedGate = await inspectPage(page);
    if (hydratedGate.challenge || hydratedGate.login) return pause("Complete sign-in or verification in Chrome, then continue manually.");
    if (portal) preparingHostedPage = false;
    const filledNames = new Set();
    const fields = await form.locator('textarea, input:not([type]), input:is([type="text"],[type="email"],[type="tel"],[type="url"],[type="number"])').all();
    for (const field of fields) {
      if (!(await field.isVisible()) || !(await field.isEditable()) || (await field.inputValue()).trim()) continue;
      const label = await field.evaluate(labelFor);
      const name = await field.getAttribute("name") || await field.getAttribute("id") || "";
      if ((!label && !name) || (portal && !name)) continue;
      const value = applicationValue(label,name,profile,job);
      if (await field.getAttribute("role") === "combobox") {
        if (!portal || !value || !/^(?:country|country of residence|current country of residence|what is your current country of residence\??|please choose the country in which you are located\.?)\s*\*?$/i.test(label.trim())) continue;
        await field.fill(String(value),{timeout:2000}).catch(()=>{});
        const choice = page.getByRole("option",{name:String(value),exact:true}).filter({visible:true});
        if (await choice.count() === 1 && await choice.click({timeout:1500}).then(()=>true).catch(()=>false)) {
          result.filledFields.push(label);
          if (name) filledNames.add(name);
        } else {
          await field.press("Escape",{timeout:1000}).catch(()=>{});
          await field.fill("",{timeout:1000}).catch(()=>{});
          await field.press("Escape",{timeout:1000}).catch(()=>{});
        }
        continue;
      }
      if (!value || /^(?:write a |describe |YOUR_|YOUR FULL NAME)|your-handle|@example\.(?:com|org|net)$/i.test(value)) continue;
      if (await field.fill(String(value),{timeout:2500}).then(() => true).catch(() => false)) {
        result.filledFields.push(label || name);
        if (name) filledNames.add(name);
      }
    }
    result.filled = result.filledFields.length;

    let cvInput;
    const expectedDigest = approvedCv ? createHash("sha256").update(approvedCv.buffer).digest("hex") : "";
    if (approvedCv && !portal) {
      const uploadGate = await inspectPage(page);
      if (uploadGate.challenge || uploadGate.login) return pause("Complete sign-in or verification in Chrome, then continue manually.");
      const cvInputs = [];
      for (const input of await form.locator('input[type="file"]:enabled').all()) {
        if (/(?:^|[^\p{L}])(?:cv|resume|résumé)(?:$|[^\p{L}])/iu.test(await input.evaluate(labelFor))) cvInputs.push(input);
      }
      if (cvInputs.length === 1) {
        const input = cvInputs[0];
        const uploadTarget = await input.evaluate(el => {
          const form = el.form;
          const accepted = el.accept.toLowerCase().split(",").map(type => type.trim()).filter(Boolean);
          const acceptsPdf = !accepted.length || accepted.some(type => [".pdf", "application/pdf", "application/*", "*/*"].includes(type));
          if (!el.name || el.files.length || !acceptsPdf || !form || form.method !== "post"
            || form.enctype !== "multipart/form-data" || (form.target && form.target !== "_self")) return "";
          return form.action;
        });
        if (webUrl(uploadTarget, { httpsOnly: true })?.origin === url.origin) {
          if (beforeAttach && !beforeAttach()) return pause("The CV approval changed. Review the queue before attaching a PDF.");
          cvInput = input;
          result.uploaded = await cvInput.setInputFiles(approvedCv, { timeout: 2500 }).then(async () => {
            return cvInput.evaluate(async (el, expected) => {
              if (el.files.length !== 1 || el.files[0].name !== expected.name) return false;
              const hash = await crypto.subtle.digest("SHA-256", await el.files[0].arrayBuffer());
              return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("") === expected.digest;
            }, { name: approvedCv.name, digest: expectedDigest });
          }).catch(() => false);
        }
      }
    }

    if (portal) {
      const manual = [];
      const candidates = await form.locator('[required], [aria-required="true"], fieldset').all();
      for (const field of candidates) {
        const details = await field.evaluate(el => ({ file:el.type === "file", group:el.tagName === "FIELDSET",
          visible:el.getClientRects().length > 0, choice:el.type === "radio" || el.type === "checkbox" || el.getAttribute("role") === "combobox",
          key:el.name || el.id, combo:el.getAttribute("role") === "combobox", value:el.value, valid:el.validity?.valid, labelled:Boolean(el.id || el.name || el.labels?.length || el.getAttribute("aria-label") || el.getAttribute("aria-labelledby")), selected:Boolean(el.querySelector?.("input:checked")) }));
        if (details.group && details.visible && !details.selected) {
          const legend = await field.locator("legend").first().textContent({timeout:500}).catch(()=>null);
          if (legend?.trim()) manual.push(legend.trim());
        } else if (details.file || (details.visible && details.labelled && (details.choice || !details.value || details.valid === false) && !(details.combo && filledNames.has(details.key)))) {
          manual.push(await field.evaluate(labelFor) || (details.file ? "CV or required attachment" : "Required application field"));
        }
      }
      result.requiredFields = [...new Set(manual)];
      return pause(portal.name + " fields filled where verified. Check the remaining answers and attachments, then submit in Chrome.");
    }

    const controls = await form.evaluate((node, known) => {
      const fields = Array.from(node.elements);
      const manual = fields.filter(el => !el.disabled && (el.required || el.getAttribute("aria-required") === "true")
        && (el.type === "checkbox" || el.type === "radio" || el.type === "select-one" || !el.validity?.valid
          || (el.type !== "file" && !known.includes(el.name || el.id))));
      const extras = Array.from(node.querySelectorAll('[aria-required="true"], [contenteditable="true"]')).filter(el =>
        !fields.includes(el) && el.getClientRects().length > 0);
      return [...manual,...extras].map(el => Array.from(el.labels || [],label => label.innerText).join(" ").trim()
        || el.getAttribute("aria-label") || el.name || "Unlabelled required field");
    },[...filledNames]);
    result.requiredFields = [...new Set(controls)];
    if (!autoSubmit) {
      if (approvedCv && !result.uploaded) return pause("The approved CV could not be attached automatically. Check the upload field and finish in Chrome.");
      return pause("Review and submit in Chrome.");
    }
    if (result.requiredFields.length) return pause("Complete the listed fields and submit in Chrome.");
    if (!result.uploaded) return pause("The approved CV needs a clear upload field. Attach it and finish in Chrome.");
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
      return form && form.method.toLowerCase() === "post" && form.enctype === "multipart/form-data" && (!form.target || form.target === "_self")
        && !el.hasAttribute("formaction") && !el.hasAttribute("formmethod") && !el.hasAttribute("formtarget") && !el.hasAttribute("formenctype")
        && !form.noValidate && !el.formNoValidate && form.checkValidity() ? form.action : "";
    });
    const action = webUrl(target,{httpsOnly:true});
    if (!action || action.origin !== url.origin || !approvedApplyOrigins().includes(action.origin)) {
      return pause("Auto-Apply requires a supported form that sends the CV to the approved employer origin. Review it in Chrome.");
    }
    const sentCv = await cvInput.evaluate(async input => {
      const files = new FormData(input.form).getAll(input.name);
      if (files.length !== 1 || !(files[0] instanceof File)) return null;
      const file = files[0];
      const hash = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      return { name: file.name, sha256: Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, "0")).join("") };
    }).catch(() => null);
    if (sentCv?.name !== approvedCv.name || sentCv.sha256 !== expectedDigest) {
      return pause("The form attachment could not be verified. Check the CV and submit manually in Chrome.");
    }
    if (!beforeSubmit?.()) return pause("The CV approval changed or a prior attempt is on record. Review the queue before continuing.");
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
