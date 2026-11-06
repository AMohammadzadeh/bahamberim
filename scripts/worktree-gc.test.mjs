import assert from "node:assert/strict";
import { test } from "node:test";
import { parseWorktrees, planGc, renderPlan } from "./worktree-gc.mjs";

const porcelain = [
  "worktree E:/Python Projects/BahamBerim",
  "HEAD 422cd89aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa",
  "branch refs/heads/main",
  "",
  "worktree E:/Python Projects/bahamberim-136",
  "HEAD 994a2dfbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb",
  "branch refs/heads/claude/136-install-prompt",
  "",
  "worktree E:/Python Projects/bahamberim-139",
  "HEAD f814b23cccccccccccccccccccccccccccccccccc",
  "branch refs/heads/claude/139-push-for-real",
  "",
  "worktree C:/Users/Asus/.t3/worktrees/BahamBerim/t3-e7c8145a",
  "HEAD bae610fdddddddddddddddddddddddddddddddddd",
  "detached",
  "",
].join("\n");

test("parses git worktree list --porcelain into path, head and branch", () => {
  const wts = parseWorktrees(porcelain);
  assert.equal(wts.length, 4);
  assert.deepEqual(wts[1], { path: "E:/Python Projects/bahamberim-136", head: "994a2dfbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb", branch: "claude/136-install-prompt" });
  assert.equal(wts[3].branch, null);
});

test("removes clean worktrees of merged PRs; keeps the root, open PRs, dirty trees and T3-managed trees", () => {
  const plan = planGc({
    worktrees: parseWorktrees(porcelain),
    root: "E:\\Python Projects\\BahamBerim\\",
    mergedBranches: new Set(["claude/136-install-prompt", "main"]),
    inMain: (head) => head.startsWith("bae610f"),
    dirty: () => false,
  });
  assert.deepEqual(plan.remove.map((w) => w.path), ["E:/Python Projects/bahamberim-136"]);
  assert.deepEqual(plan.keep.map((w) => [w.branch, w.reason]), [
    ["claude/139-push-for-real", "its PR is not merged"],
    [null, "managed by T3"],
  ]);
});

test("a detached worktree whose head is already in main is removed when it is not T3's", () => {
  const plan = planGc({
    worktrees: [{ path: "E:/a", head: "1", branch: "main" }, { path: "E:/Python Projects/bahamberim-pr73", head: "abc", branch: null }],
    root: "E:/a",
    mergedBranches: new Set(),
    inMain: () => true,
    dirty: () => false,
  });
  assert.deepEqual(plan.remove.map((w) => [w.path, w.reason]), [["E:/Python Projects/bahamberim-pr73", "detached, head already in origin/main"]]);
});

test("a branch name with a merged PR and an open PR is treated as open", () => {
  const plan = planGc({
    worktrees: parseWorktrees(porcelain),
    root: "E:/Python Projects/BahamBerim",
    mergedBranches: new Set(["claude/136-install-prompt"]),
    openBranches: new Set(["claude/136-install-prompt"]),
    inMain: () => false,
    dirty: () => false,
  });
  assert.equal(plan.remove.length, 0);
});

test("the first listed worktree and any checkout of main are never removed, whatever root says", () => {
  const plan = planGc({ worktrees: parseWorktrees(porcelain), root: "E:/elsewhere", mergedBranches: new Set(["main"]), inMain: () => true, dirty: () => false });
  assert.ok(!plan.remove.some((w) => w.branch === "main"));
  assert.ok(!plan.keep.some((w) => w.branch === "main"));
});

test("a merged worktree with uncommitted changes is kept and says so", () => {
  const plan = planGc({
    worktrees: parseWorktrees(porcelain),
    root: "E:/Python Projects/BahamBerim",
    mergedBranches: new Set(["claude/136-install-prompt"]),
    inMain: () => false,
    dirty: (path) => path.endsWith("-136"),
  });
  assert.equal(plan.remove.length, 0);
  assert.equal(plan.keep.find((w) => w.path.endsWith("-136")).reason, "uncommitted changes");
});

test("the plan prints one line per removal and lists what was kept", () => {
  const text = renderPlan(
    { remove: [{ path: "E:/x", branch: "claude/1-a", reason: "PR for claude/1-a merged" }], keep: [{ path: "E:/y", branch: null, reason: "detached head not in origin/main" }] },
    { dryRun: true },
  );
  assert.match(text, /would remove E:\/x \(PR for claude\/1-a merged\)/);
  assert.match(text, /kept 1:\n {2}E:\/y {2}\(detached\) {2}detached head not in origin\/main/);
});
