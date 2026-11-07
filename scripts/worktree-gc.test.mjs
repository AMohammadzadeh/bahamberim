import assert from "node:assert/strict";
import { test } from "node:test";
import { gc, parseWorktrees, planGc, renderPlan } from "./worktree-gc.mjs";

const root = { path: "E:/Python Projects/BahamBerim", head: "abc", branch: "main" };
const tree = (path, branch) => ({ path, branch, head: "abc" });
const t3 = tree("C:/Users/Asus/.t3/worktrees/BahamBerim/t3-e682d8f7", "codex/13-security-headers");
const manual = tree("E:/Python Projects/bahamberim-19", "codex/19-remove-unused-audience");
const nested = tree("E:/Python Projects/BahamBerim/tmp/worktrees/codex-157-cache-check-location", "codex/157-npm-build-cache");
const placeholder = tree("E:/worktrees/BahamBerim/t3-16c4d23b", "t3/review");
const detached = tree("C:/Users/Asus/.t3/worktrees/BahamBerim/t3-e7c8145a", null);
const worktrees = [root, t3, manual, nested, placeholder, detached];
const mergedBranches = new Set([t3.branch, manual.branch, nested.branch]);
const plan = (overrides = {}) => planGc({ worktrees, root: root.path, mergedBranches, dirty: () => false, ...overrides });

test("parses porcelain paths containing spaces, CRLF and detached heads", () => {
  const text = worktrees.map(w => `worktree ${w.path}\r\nHEAD ${w.head}\r\n${w.branch ? `branch refs/heads/${w.branch}` : "detached"}\r\n`).join("\r\n");
  assert.deepEqual(parseWorktrees(text), worktrees);
});

test("merged PRs are removable at manual, T3 and nested locations; every worktree is reported", () => {
  const result = plan();
  assert.deepEqual(result.remove.map(w => w.path), [t3.path, manual.path, nested.path]);
  assert.equal(result.remove.length + result.keep.length, worktrees.length);
  assert.deepEqual(result.keep.map(w => [w.path, w.reason]), [
    [root.path, "root checkout or main"],
    [placeholder.path, "unknown, owner decides"],
    [detached.path, "unknown, owner decides"],
  ]);
});

test("dirty merged T3 and manual trees are kept; dirty unknowns say why", () => {
  const result = plan({ dirty: () => true });
  assert.equal(result.remove.length, 0);
  assert.ok(result.keep.slice(1).every(w => w.reason === "uncommitted changes"));
});

test("an open PR protects a reused merged branch name", () => {
  const result = plan({ openBranches: new Set([t3.branch]) });
  assert.equal(result.keep.find(w => w.path === t3.path).reason, "its PR is open");
  assert.ok(!result.remove.some(w => w.path === t3.path));
});

test("protects first entry, main and explicit root even with merged PRs", () => {
  const trees = [tree("E:/first", "codex/1-x"), tree("E:/main", "main"), tree("E:/root", "codex/2-x")];
  const result = plan({ worktrees: trees, root: "e:\\ROOT\\", mergedBranches: new Set(trees.map(w => w.branch)) });
  assert.equal(result.remove.length, 0);
  assert.equal(result.keep.length, 3);
});

test("detached heads stay unknown even when their commit equals main", () => {
  assert.equal(plan().keep.find(w => w.path === detached.path).reason, "unknown, owner decides");
});

test("T3 placeholder with a merged PR follows PR state, not its name", () => {
  assert.ok(plan({ mergedBranches: new Set([placeholder.branch]) }).remove.some(w => w.path === placeholder.path));
});

test("dry run collects from the selected repo and never calls a mutating command", () => {
  const text = gc({ dryRun: true, cwd: root.path }, {
    collect: cwd => { assert.equal(cwd, root.path); return plan(); },
    runGit: () => assert.fail("dry run must not remove, prune or delete branches"),
  });
  for (const w of worktrees) assert.ok(text.includes(w.path));
  assert.match(text, /would remove/);
  assert.doesNotMatch(text, /worktree-gc: removed/);
});

test("real GC removes without force, prunes, and reports failures as kept", () => {
  const calls = [];
  const text = gc({ cwd: root.path }, {
    collect: () => plan(),
    runGit: (args, cwd) => {
      assert.equal(cwd, root.path);
      calls.push(args);
      if (args[0] === "worktree" && args[1] === "remove" && args[2] === t3.path) throw new Error("changed after planning");
    },
  });
  assert.ok(calls.every(args => !args.includes("--force")));
  assert.ok(!calls.some(args => args[0] === "branch" && args.includes(t3.branch)));
  assert.deepEqual(calls.at(-1), ["worktree", "prune"]);
  assert.match(text, /remove failed: changed after planning/);
  assert.ok(!text.includes(`worktree-gc: removed ${t3.path}`));
  assert.ok(text.includes(`worktree-gc: removed ${manual.path}`));
});

test("an empty plan reports no removals", () => {
  assert.equal(renderPlan({ remove: [], keep: [] }, { dryRun: true }), "worktree-gc: nothing to remove");
});

test("board summary counts completed removals and failed removals as kept; dry-run still lists every tree", () => {
  const dependencies = {
    collect: () => plan(),
    runGit: args => {
      if (args[0] === "worktree" && args[1] === "remove" && args[2] === t3.path) throw new Error("dirty now");
    },
  };
  assert.equal(gc({ summary: true }, dependencies), "worktree-gc: 2 removed, 4 kept; run `node scripts/worktree-gc.mjs --dry-run` for the list");
  const dryRun = gc({ summary: true, dryRun: true }, { ...dependencies, runGit: () => assert.fail("dry run mutated") });
  for (const w of worktrees) assert.ok(dryRun.includes(w.path));
  assert.match(dryRun, /would remove/);
});
