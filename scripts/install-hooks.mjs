// Points git at .githooks so the pre-push check runs on every clone and worktree.
// Runs from npm postinstall; does nothing outside a git checkout (CI, Docker build) or when
// core.hooksPath is already set to something else on purpose.

import { execFileSync } from "node:child_process";

function git(args) {
  return execFileSync("git", args, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"], windowsHide: true }).trim();
}

try {
  git(["rev-parse", "--git-dir"]);
} catch {
  process.exit(0);
}

let current = "";
try {
  current = git(["config", "--get", "core.hooksPath"]);
} catch {
  // unset
}

if (current && current !== ".githooks") {
  console.log(`install-hooks: core.hooksPath is ${current}; leaving it`);
} else if (current !== ".githooks") {
  git(["config", "core.hooksPath", ".githooks"]);
  console.log("install-hooks: core.hooksPath set to .githooks (pre-push runs typecheck and unit tests)");
}
