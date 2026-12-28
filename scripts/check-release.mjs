import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { ROOT_DIR } from "./copilot-helpers.mjs";

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT_DIR, encoding: "utf8" }).split("\0").filter(Boolean);
const allowedPrivateDirectoryFiles = new Set(["cv/PUT_YOUR_MASTER_CV_HERE.txt", "local_storage_records/tailored_cvs/.gitkeep"]);
const unsafePath = /(?:^|\/)(?:\.env(?:\.[^/]+)?|profile\.json(?:\.tmp)?|portfolio\.json|ai-preferences\.json|job_applications\.json|calendar_feed_token\.txt)$|\.(?:pem|key|p12|pfx|pdf|docx?|sqlite(?:3)?|db|eml|mbox|zip|log)$/i;
const unsafe = tracked.filter(file =>
  (file.startsWith("cv/") || file.startsWith("local_storage_records/") || unsafePath.test(file))
  && file !== ".env.example" && !allowedPrivateDirectoryFiles.has(file));
assert.deepEqual(unsafe, [], "Private paths are tracked by Git");

const template = JSON.parse(fs.readFileSync(new URL("../config/profile.example.json", import.meta.url), "utf8"));
function isBlankExample(value) {
  if (typeof value === "string") return value === "";
  if (typeof value === "boolean") return true;
  if (Array.isArray(value)) return value.length === 0;
  return value !== null && typeof value === "object" && Object.values(value).every(isBlankExample);
}
assert.ok(isBlankExample(template), "Public profile example contains personal values");
const portfolio = JSON.parse(fs.readFileSync(new URL("../config/portfolio.template.json", import.meta.url), "utf8"));
assert.ok(portfolio.name === "YOUR FULL NAME" && portfolio.contact?.email === "you@example.com"
  && portfolio.contact?.linkedin === "https://www.linkedin.com/in/your-handle/"
  && portfolio.contact?.otherLink === "" && portfolio.contact?.cvPdfPath === "/Your_Name_CV.pdf",
  "Public portfolio template contains a personal identity or contact link");
const envExample = fs.readFileSync(new URL("../.env.example", import.meta.url), "utf8");
for (const line of envExample.split(/\r?\n/)) {
  const setting = /^\s*([A-Z_]+)\s*=(.*)$/.exec(line);
  if (setting && /(?:_(?:ID|USER|KEY|PASS|PASSWORD|SECRET|TOKEN))$/.test(setting[1])) {
    const value = setting[2].trim();
    const defaultCalendar = setting[1] === "GOOGLE_CALENDAR_ID" && value === "primary";
    assert.ok(!value || defaultCalendar, "Credential or account field populated in .env.example: " + setting[1]);
  }
}
const secretPattern = /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:github_pat_|gh[pousr]_|sk-proj-|sk-ant-|gsk_|xox[baprs]-)[A-Za-z0-9_-]{25,}|AIza[0-9A-Za-z_-]{35}|AKIA[A-Z0-9]{16}/;
for (const file of tracked.filter(file => /\.(?:json|md|m?js|ya?ml|txt|html|example)$/i.test(file))) {
  assert.ok(!secretPattern.test(fs.readFileSync(new URL("../" + encodeURI(file), import.meta.url), "utf8")), "Credential pattern found in " + file);
}
console.log("Release privacy checks passed.");
