/**
 * Build a clean GitHub Release ZIP strictly from Git-tracked files.
 * Guarantees .env.local, config/profile.json, cv/*, and local_storage_records/* are excluded.
 */
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { ROOT_DIR } from "./copilot-helpers.mjs";

const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, "package.json"), "utf8"));
assert.match(pkg.version, /^\d+\.\d+\.\d+$/, "Invalid package.json version");

// 1) Run privacy & release checks first
execFileSync(process.execPath, [path.join(ROOT_DIR, "scripts", "check-release.mjs")], {
  cwd: ROOT_DIR,
  stdio: "inherit",
});

// 2) Warn if uncommitted changes exist (git archive packages committed HEAD only)
const dirty = execFileSync("git", ["status", "--short"], { cwd: ROOT_DIR, encoding: "utf8" }).trim();
if (dirty) {
  console.warn("[WARN] Working tree has uncommitted changes; git archive packages HEAD only. Commit changes before cutting a final release ZIP.");
}

// 3) Build ZIP from HEAD (tracked files only — ignores all private/local files)
const outName = `local-jobagent-v${pkg.version}.zip`;
const outPath = path.join(ROOT_DIR, outName);
execFileSync(
  "git",
  ["archive", "--format=zip", `--prefix=local-jobagent-${pkg.version}/`, "-o", outPath, "HEAD"],
  { cwd: ROOT_DIR, stdio: "inherit" }
);

const bytes = fs.statSync(outPath).size;
console.log(`Built clean release archive: ${outName} (${(bytes / 1024).toFixed(1)} KB)`);
