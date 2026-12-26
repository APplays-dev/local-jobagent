import assert from "node:assert/strict";
import { once } from "node:events";
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { mkdtemp, cp, symlink, writeFile, readFile, rm } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright";

const root = fileURLToPath(new URL("../", import.meta.url));
const work = await mkdtemp(path.join(os.tmpdir(), "jobagent-smoke-"));
let child;
let browser;
let submissions = 0;
const fixture = createServer((req, res) => {
  if (req.method === "POST") submissions++;
  res.setHeader("Content-Type", "text/html");
  res.end('<form method="post"><label>First name<input name="first"></label><label>Email<input type="email" name="email"></label><label>Expected CTC<input name="ctc" required></label><label>Government ID<input name="identity" required></label><button type="submit">Submit</button></form>');
});
fixture.listen(0, "127.0.0.1");
await once(fixture, "listening");

async function launchBrowser() {
  for (const channel of [undefined, "chrome", "msedge"]) {
    try { return await chromium.launch({ headless: true, channel }); } catch {}
  }
  throw Error("No browser installed. Run npx playwright install chromium.");
}
try {
  for (const entry of ["scripts", "config/profile.example.json"]) {
    await cp(path.join(root, entry), path.join(work, entry), { recursive: true });
  }
  await symlink(path.join(root, "node_modules"), path.join(work, "node_modules"), process.platform === "win32" ? "junction" : "dir");
  const helpers = await import(pathToFileURL(path.join(work, "scripts/copilot-helpers.mjs")));
  const { discoverJobs } = await import(pathToFileURL(path.join(work, "scripts/discover.mjs")));
  const example = helpers.loadProfile();
  const profile = { ...example, fullName: "Synthetic Candidate", email: "candidate@fixture.invalid", city: "Bengaluru", country: "India",
    preferences: { ...example.preferences, indiaOnly: true, searchLocation: "Bengaluru, India", searchKeywords: ["Engineer"], expectedCtc: "INR 18 LPA", currentCtc: "INR 12 LPA" } };
  const today = new Date().toISOString();
  const hits = ["Bengaluru, India", "Pune, India", "Berlin, Germany", "Remote"].map((location, index) =>
    ({ company: { display_name: "Example Employer" }, location: { display_name: location }, title: "Engineer", created: today, redirect_url: "https://example.invalid/" + index }));
  const discovery = await discoverJobs({ profile, env: { ADZUNA_APP_ID:"fixture", ADZUNA_APP_KEY:"fixture", ADZUNA_COUNTRY:"in" },
    async fetchImpl(url) {
      if (!url.startsWith("https://api.adzuna.com")) return {};
      const request = new URL(url);
      assert.equal(request.pathname,"/v1/api/jobs/in/search/1");
      assert.equal(request.searchParams.get("where"),"Bengaluru");
      return { results: hits };
    },
  });
  assert.equal(discovery.addedCount, 2);
  assert.equal(helpers.pickAnswerForQuestion("Current CTC", {}, profile), "INR 12 LPA");
  assert.equal(helpers.pickAnswerForQuestion("Expected CTC", {}, profile), "INR 18 LPA");
  assert.equal(helpers.pickAnswerForQuestion("Government ID", {}, profile), "");
  helpers.saveTracker([]);

  const bootstrap = "import { chromium } from 'playwright';\n" +
    "const launch = chromium.launchPersistentContext.bind(chromium);\nchromium.launchPersistentContext = (dir, opts) => launch(dir, { ...opts, headless: true });\n" +
    "await import('./scripts/server.mjs');";
  await writeFile(path.join(work, "bootstrap.mjs"), bootstrap);
  const reserved = createServer().listen(0, "127.0.0.1");
  await once(reserved, "listening");
  const port = reserved.address().port;
  await new Promise(resolve => reserved.close(resolve));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) =>
    /^(path|systemroot|windir|temp|tmp|home|userprofile|appdata|localappdata|playwright_browsers_path|programfiles.*)$/i.test(key)));
  child = spawn(process.execPath, ["bootstrap.mjs"], { cwd: work, env: { ...env, HOST:"127.0.0.1", JOB_COPILOT_PORT:String(port) }, stdio:["ignore","pipe","inherit"] });
  await Promise.race([once(child.stdout, "data"), once(child, "exit").then(() => { throw Error("Server exited before startup"); })]);
  const base = "http://127.0.0.1:" + port;
  async function api(route, body, status = 200) {
    const response = await fetch(base + route, { signal: AbortSignal.timeout(35000),
      ...(body === undefined ? {} : { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify(body) }) });
    assert.equal(response.status, status, route + " " + (response.status === status ? "" : await response.text()));
    return response;
  }
  assert.equal((await (await api("/api/data")).json()).profile.fullName, "");
  browser = await launchBrowser();
  const page = await browser.newPage();
  const browserErrors = [];
  page.on("pageerror", e => browserErrors.push(e.message));
  page.on("dialog", dialog => dialog.accept());
  await page.goto(base);
  for (const name of ["Applied Roles", "Ready Queue", "Insights", "Add Job", "My Profile", "Settings", "My Profile", "Edit Profile"]) {
    await page.getByRole("button", { name, exact:true }).click();
  }
  await page.locator('input[name="fullName"]').fill(profile.fullName);
  await page.locator('input[name="email"]').fill(profile.email);
  await page.locator('input[name="city"]').fill(profile.city);
  await page.locator('input[name="country"]').fill(profile.country);
  await page.locator('input[name="expectedCtc"]').fill(profile.preferences.expectedCtc);
  await page.locator('input[name="currentCtc"]').fill(profile.preferences.currentCtc);
  await page.locator('input[name="indiaOnly"]').check();
  const saving = page.waitForResponse(response => response.url().endsWith("/api/profile"));
  await page.getByRole("button", { name:"Save Profile", exact:true }).click();
  assert.ok((await saving).ok());
  const saved = JSON.parse(await readFile(path.join(work,"config/profile.json"),"utf8"));
  assert.equal(saved.location,"Bengaluru, India");
  assert.equal(saved.preferences.indiaOnly,true);
  const { job } = await (await api("/api/add-job", { title:"Engineer", company:"Example Employer", applyUrl:"http://127.0.0.1:" + fixture.address().port })).json();
  const mail = { jobId:job.id, to:"recruiter@fixture.invalid", subject:"Fixture mail", body:"Fixture draft", attachment:"master" };
  assert.match((await (await api("/api/email-apply", mail, 400)).json()).error, /confirm/i);
  assert.match((await (await api("/api/email-apply", {...mail, dryRun:true}, 400)).json()).error, /CV/);
  assert.equal((await (await api("/api/tailor",{id:job.id})).json()).ok,true);
  const pdf = await (await api("/api/tailor-pdf",{id:job.id})).json();
  assert.match(Buffer.from(await (await api("/api/cv/" + encodeURIComponent(pdf.fileName))).arrayBuffer()).subarray(0,5).toString(), /%PDF-/);
  assert.ok((await (await api("/api/email-apply",{...mail, attachment:"tailored", dryRun:true})).json()).attachedCv.endsWith(".pdf"));
  const result = await (await api("/api/autofill", {id:job.id})).json();
  assert.equal(result.submitted,false);
  assert.equal(submissions,0);
  assert.ok(result.filledFields.includes("Expected CTC"));
  assert.ok(result.requiredFields.includes("Government ID"));
  assert.equal(helpers.loadTracker()[0].status,"Ready to Apply");
  await api("/api/status",{id:job.id,status:"Interview",interviewAt:"2027-01-15T15:00:00Z"});
  assert.match(await (await api("/api/calendar-all.ics")).text(), /BEGIN:VEVENT/);
  assert.deepEqual(browserErrors,[]);
  console.log("Fresh dashboard, India discovery, review-only prefill, email preview, PDF and calendar smoke passed.");
} finally {
  if (browser) await browser.close();
  if (child?.exitCode === null && child.signalCode === null) {
    const exited = once(child,"exit");
    child.kill('SIGINT');
    const killTimer = setTimeout(() => child.kill('SIGKILL'), 10000);
    try { await exited; } finally { clearTimeout(killTimer); }
  }
  await new Promise(resolve => fixture.close(resolve));
  await rm(work,{recursive:true,force:true,maxRetries:5,retryDelay:300});
}
