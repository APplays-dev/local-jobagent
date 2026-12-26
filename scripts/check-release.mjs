import assert from "node:assert/strict";
import fs from "node:fs";
import { execFileSync } from "node:child_process";
import { ROOT_DIR } from "./copilot-helpers.mjs";

const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: ROOT_DIR, encoding: "utf8" }).split("\0").filter(Boolean);
const allowedPrivateDirectoryFiles = new Set(["cv/PUT_YOUR_MASTER_CV_HERE.txt", "local_storage_records/tailored_cvs/.gitkeep"]);
const unsafePath = /(?:^|\/)(?:\.env(?:\.[^/]+)?|profile\.json|profile\.json\.tmp|ai-preferences\.json)$|\.(?:pem|key|p12|pfx|pdf|docx|sqlite(?:3)?|db|zip|log)$/i;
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
const secretPattern = /-----BEGIN (?:[A-Z ]+ )?PRIVATE KEY-----|(?:ghp_|github_pat_)[A-Za-z0-9_]{30,}|sk-proj-[A-Za-z0-9_-]{35,}|AIza[0-9A-Za-z_-]{35}/;
for (const file of tracked.filter(file => /\.(?:json|md|m?js|ya?ml|txt|html|example)$/i.test(file))) {
  assert.ok(!secretPattern.test(fs.readFileSync(new URL("../" + encodeURI(file), import.meta.url), "utf8")), "Credential pattern found in " + file);
}
console.log("Release privacy checks passed.");
