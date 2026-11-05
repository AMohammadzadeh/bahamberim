// Removes the worktrees the loop leaves behind. A ticket gets a worktree (pull-ticket §3) and the PR
// deletes the remote branch when it merges, but the worktree and its node_modules stay on disk. Run
// by `board.mjs --refresh` at the start of every /next tick, or by hand:
//
//   node scripts/worktree-gc.mjs            # remove what is safe to remove, print what was kept and why
//   node scripts/worktree-gc.mjs --dry-run  # print the plan only
//
// Safe means: the worktree's branch has a merged PR (gh), or the worktree is detached and its head is
// already in origin/main, and nothing is uncommitted there. Everything else is kept and listed, so a
// human can decide. The pure part, planGc(), is tested in scripts/worktree-gc.test.mjs.

import { execFileSync } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

export const ROOT = fileURLToPath(new URL("..", import.meta.url)).replace(/[\\/]$/, "");

/** `git worktree list --porcelain` as objects: { path, head, branch (null when detached) }. Pure. */
export function parseWorktrees(porcelain) {
  const out = [];
  let cur = null;
  for (const line of porcelain.split(/\r?\n/)) {
    if (line.startsWith("worktree ")) {
      cur = { path: line.slice(9).trim(), head: null, branch: null };
      out.push(cur);
    } else if (cur && line.startsWith("HEAD ")) cur.head = line.slice(5).trim();
    else if (cur && line.startsWith("branch ")) cur.branch = line.slice(7).trim().replace(/^refs\/heads\//, "");
  }
  return out;
}

const same = (a, b) => a.replace(/\\/g, "/").replace(/\/$/, "").toLowerCase() === b.replace(/\\/g, "/").replace(/\/$/, "").toLowerCase();

/**
 * Decide, for each worktree, remove or keep and why. Pure.
 * @param {object} p
 * @param {{path:string, head:string|null, branch:string|null}[]} p.worktrees
 * @param {string} p.root  the main checkout; never removed (nor is the first worktree listed, nor one on main)
 * @param {Set<string>} p.mergedBranches  head branches of merged PRs
 * @param {(head:string)=>boolean} p.inMain  is this commit already in origin/main
 * @param {(path:string)=>boolean} p.dirty  does the worktree have uncommitted tracked changes
 */
export function planGc({ worktrees, root, mergedBranches, inMain, dirty }) {
  const remove = [];
  const keep = [];
  for (const [i, wt] of worktrees.entries()) {
    if (i === 0 || wt.branch === "main" || same(wt.path, root)) continue;
    const merged = wt.branch ? mergedBranches.has(wt.branch) : wt.head ? inMain(wt.head) : false;
    if (!merged) {
      keep.push({ ...wt, reason: wt.branch ? "its PR is not merged" : "detached head not in origin/main" });
      continue;
    }
    if (dirty(wt.path)) {
      keep.push({ ...wt, reason: "uncommitted changes" });
      continue;
    }
    remove.push({ ...wt, reason: wt.branch ? `PR for ${wt.branch} merged` : "detached, head already in origin/main" });
  }
  return { remove, keep };
}

export function renderPlan({ remove, keep }, { dryRun = false } = {}) {
  const lines = [];
  const verb = dryRun ? "would remove" : "removed";
  if (remove.length === 0) lines.push("worktree-gc: nothing to remove");
  for (const w of remove) lines.push(`worktree-gc: ${verb} ${w.path} (${w.reason})`);
  if (keep.length) {
    lines.push(`worktree-gc: kept ${keep.length}:`);
    for (const w of keep) lines.push(`  ${w.path}  ${w.branch ?? "(detached)"}  ${w.reason}`);
  }
  return lines.join("\n");
}

// ---- git and gh access -----------------------------------------------------------------------

function run(cmd, args, opts = {}) {
  return execFileSync(cmd, args, { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"], windowsHide: true, ...opts }).trim();
}
const git = (args, cwd = ROOT) => run("git", ["-C", cwd, ...args]);

export function mergedBranchesFromGh() {
  const json = run("gh", ["pr", "list", "--state", "merged", "--limit", "300", "--json", "headRefName"], { cwd: ROOT });
  return new Set(JSON.parse(json).map((p) => p.headRefName));
}

export function collectPlan() {
  const worktrees = parseWorktrees(git(["worktree", "list", "--porcelain"]));
  const mergedBranches = mergedBranchesFromGh();
  const inMain = (head) => {
    try {
      git(["merge-base", "--is-ancestor", head, "origin/main"]);
      return true;
    } catch {
      return false;
    }
  };
  const dirty = (path) => {
    try {
      return git(["status", "--porcelain", "--untracked-files=no"], path) !== "";
    } catch {
      return true; // unreadable worktree: keep it
    }
  };
  return planGc({ worktrees, root: ROOT, mergedBranches, inMain, dirty });
}

/** Remove what the plan says. Returns the lines to print. */
export function gc({ dryRun = false } = {}) {
  const plan = collectPlan();
  const failed = [];
  if (!dryRun) {
    for (const w of plan.remove) {
      try {
        git(["worktree", "remove", "--force", w.path]);
        if (w.branch) {
          try {
            git(["branch", "-D", w.branch]);
          } catch {
            // the branch may be checked out nowhere else and already gone; fine
          }
        }
      } catch (e) {
        failed.push({ ...w, reason: `remove failed: ${String(e.stderr ?? e.message).trim().split("\n")[0]}` });
      }
    }
    git(["worktree", "prune"]);
  }
  const done = { remove: plan.remove.filter((w) => !failed.some((f) => f.path === w.path)), keep: [...plan.keep, ...failed] };
  return renderPlan(done, { dryRun });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  console.log(gc({ dryRun: process.argv.includes("--dry-run") }));
}
