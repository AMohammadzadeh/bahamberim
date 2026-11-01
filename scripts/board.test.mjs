import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { buildBoard, classifyPr, classifyTickets, riskyAreas } from "./board.mjs";

// Shapes recorded from `gh pr list --json ...` and the GraphQL query on 2026-11-02, trimmed.
const OWNER = "AMohammadzadeh";
const green = [
  { name: "checks", conclusion: "SUCCESS", status: "COMPLETED" },
  { name: "e2e", conclusion: "SUCCESS", status: "COMPLETED" },
];
const red = [
  { name: "checks", conclusion: "FAILURE", status: "COMPLETED" },
  { name: "e2e", conclusion: "SUCCESS", status: "COMPLETED" },
];
const pending = [
  { name: "checks", conclusion: null, status: "IN_PROGRESS" },
  { name: "e2e", conclusion: null, status: "IN_PROGRESS" },
];

function pr(number, head, overrides = {}) {
  return {
    number,
    title: `PR ${number}`,
    isDraft: false,
    author: { login: head.startsWith("dependabot/") ? "app/dependabot" : OWNER },
    headRefName: head,
    headRefOid: "0123456789abcdef",
    labels: [],
    mergeable: "MERGEABLE",
    mergeStateStatus: "CLEAN",
    statusCheckRollup: green,
    files: [{ path: "src/components/x.tsx" }],
    ...overrides,
    ...(overrides.labels ? { labels: overrides.labels.map((name) => ({ name })) } : {}),
  };
}

function detail({ closes = [{ number: 1, state: "OPEN" }], threads = [], reviews = [], comments = [] } = {}) {
  return {
    closingIssuesReferences: { nodes: closes },
    reviewThreads: {
      nodes: threads.map((t, i) => ({
        id: `T_${i}`,
        isResolved: t.resolved ?? false,
        comments: { nodes: [{ databaseId: 100 + i, path: "src/x.ts", body: t.body, author: { login: OWNER } }] },
        last: { nodes: [{ body: t.last ?? t.body, author: { login: OWNER } }] },
      })),
    },
    reviews: { nodes: reviews.map((body) => ({ body, author: { login: OWNER } })) },
    comments: { nodes: comments.map((c) => (typeof c === "string" ? { body: c, author: { login: OWNER } } : c)) },
  };
}

test("risky areas follow the merge-pass table and ignore test files", () => {
  assert.deepEqual(riskyAreas(["src/lib/core/auth.ts", "src/lib/core/links.ts"]), ["auth", "core"]);
  assert.deepEqual(riskyAreas(["src/lib/core/links.test.ts"]), []);
  assert.deepEqual(riskyAreas([".github/workflows/ci.yml", "drizzle/0003_x.sql"]), ["migrations", "deploy"]);
  assert.deepEqual(riskyAreas(["src/components/x.tsx"]), []);
});

test("my PR with conflicts, red CI, or a blocked label goes back to me through fix-pr", () => {
  const conflicts = classifyPr(pr(87, "claude/86-x", { mergeable: "CONFLICTING", mergeStateStatus: "DIRTY", labels: ["blocked"] }), detail(), "claude");
  assert.equal(conflicts.next, "fix-pr");
  assert.equal(conflicts.owner, "claude");
  assert.match(conflicts.why, /conflicts with main/);

  const ci = classifyPr(pr(48, "claude/5-x", { statusCheckRollup: red }), detail(), "claude");
  assert.equal(ci.next, "fix-pr");
  assert.match(ci.why, /CI failed/);

  const blocked = classifyPr(pr(50, "claude/7-x", { labels: ["blocked"] }), detail(), "claude");
  assert.equal(blocked.next, "fix-pr");
  assert.match(blocked.why, /merge pass/);
});

test("a PR without an open Closes issue is a fix for its author, dependabot excepted", () => {
  const none = classifyPr(pr(53, "claude/22-x"), detail({ closes: [] }), "claude");
  assert.equal(none.next, "fix-pr");
  assert.match(none.why, /no Closes/);
  const closed = classifyPr(pr(53, "claude/22-x"), detail({ closes: [{ number: 22, state: "CLOSED" }] }), "claude");
  assert.match(closed.why, /Closes issue is closed/);
  const bot = classifyPr(pr(107, "dependabot/npm_and_yarn/x"), detail({ closes: [] }), "claude");
  assert.equal(bot.next, "merge-pass");
});

test("unanswered review threads route to the implementer; threads answered with 'fixed in' do not", () => {
  const open = classifyPr(
    pr(54, "claude/24-x", { labels: ["needs-review"] }),
    detail({ threads: [{ body: "blocking: scrub the release" }, { body: "nit", resolved: true }] }),
    "codex",
  );
  assert.equal(open.owner, "claude");
  assert.equal(open.next, "fix-pr");
  assert.equal(open.threads.length, 1);
  assert.equal(open.threads[0].blocking, true);

  const answered = classifyPr(
    pr(54, "claude/24-x", { labels: ["needs-review"] }),
    detail({ threads: [{ body: "blocking: scrub the release", last: "fixed in 253671a" }], reviews: ["[review round 1] two blocking"] }),
    "codex",
  );
  assert.equal(answered.owner, "codex");
  assert.equal(answered.next, "review-pr");
  assert.match(answered.why, /round 2 by codex/);
});

test("needs-review on the other agent's PR is my review; the third round goes to the owner", () => {
  const first = classifyPr(pr(85, "codex/81-x", { labels: ["needs-review"] }), detail(), "claude");
  assert.deepEqual([first.owner, first.next], ["claude", "review-pr"]);
  const third = classifyPr(
    pr(85, "codex/81-x", { labels: ["needs-review"] }),
    detail({ reviews: ["[review round 1] x", "[review round 2] y"] }),
    "claude",
  );
  assert.deepEqual([third.owner, third.next, third.state], ["owner", "owner", "third round"]);
});

test("a risky PR without the other agent's approval needs review even without the label", () => {
  const r = classifyPr(pr(60, "codex/61-x", { files: [{ path: "src/lib/core/reminders.ts" }] }), detail(), "claude");
  assert.deepEqual([r.owner, r.next], ["claude", "review-pr"]);
  assert.match(r.why, /label needs-review/);
});

test("needs-go waits on the owner until a go comment by the owner exists", () => {
  const base = { labels: ["needs-go", "approved-by:codex"] };
  const waiting = classifyPr(pr(53, "claude/22-x", base), detail(), "claude");
  assert.deepEqual([waiting.owner, waiting.next, waiting.state], ["owner", "owner", "needs go"]);
  const agentGo = classifyPr(pr(53, "claude/22-x", base), detail({ comments: [{ body: "go", author: { login: "someone-else" } }] }), "claude");
  assert.equal(agentGo.owner, "owner");
  const gone = classifyPr(pr(53, "claude/22-x", base), detail({ comments: ["Go ahead, merge it"] }), "claude");
  assert.deepEqual([gone.owner, gone.next, gone.go], ["merge", "merge-pass", 1]);
  const deploy = classifyPr(pr(70, "codex/62-x", { labels: ["approved-by:claude"], files: [{ path: "liara.json" }] }), detail(), "claude");
  assert.equal(deploy.state, "needs go");
});

test("approved risky PR with a stale needs-review label is mergeable; pending CI waits", () => {
  const stale = classifyPr(pr(110, "codex/72-x", { labels: ["needs-review", "approved-by:claude"], mergeStateStatus: "BEHIND", files: [{ path: "docs/liara-deployment.md" }] }), detail({ comments: ["go"] }), "claude");
  assert.deepEqual([stale.owner, stale.next], ["merge", "merge-pass"]);
  assert.match(stale.why, /behind main/);
  const wait = classifyPr(pr(102, "claude/94-x", { statusCheckRollup: pending }), detail(), "claude");
  assert.deepEqual([wait.owner, wait.next], ["ci", "wait"]);
  const draft = classifyPr(pr(49, "codex/phase-0", { isDraft: true }), detail(), "claude");
  assert.deepEqual([draft.owner, draft.next], ["codex", "implementer"]);
});

test("dependabot: blocked, red CI or conflicts go to the owner; green goes to the merge pass", () => {
  const blocked = classifyPr(pr(73, "dependabot/github_actions/x", { labels: ["blocked"] }), detail({ closes: [] }), "claude");
  assert.deepEqual([blocked.owner, blocked.state], ["owner", "dependabot blocked"]);
  const failing = classifyPr(pr(78, "dependabot/npm_and_yarn/y", { statusCheckRollup: red }), detail({ closes: [] }), "claude");
  assert.equal(failing.owner, "owner");
  assert.match(failing.why, /CI failed/);
  const dirty = classifyPr(pr(79, "dependabot/npm_and_yarn/z", { mergeStateStatus: "DIRTY" }), detail({ closes: [] }), "claude");
  assert.match(dirty.why, /conflicts/);
  const ok = classifyPr(pr(107, "dependabot/npm_and_yarn/x"), detail({ closes: [] }), "claude");
  assert.equal(ok.next, "merge-pass");
  const unknown = classifyPr(pr(3, "t3/integrate", {}), detail(), "claude");
  assert.deepEqual([unknown.owner, unknown.state], ["owner", "unknown branch"]);
});

test("a skipped or neutral required check counts as not run, not as failed", () => {
  const skipped = [
    { name: "checks", conclusion: "SKIPPED", status: "COMPLETED" },
    { name: "e2e", conclusion: "SUCCESS", status: "COMPLETED" },
  ];
  const r = classifyPr(pr(5, "claude/1-x", { statusCheckRollup: skipped }), detail(), "claude");
  assert.deepEqual([r.ci.checks, r.next], ["MISSING", "wait"]);
});

test("RISKY covers every path the merge-pass table and CODEOWNERS name", () => {
  const root = new URL("../", import.meta.url);
  const table = readFileSync(new URL(".agents/skills/merge-pass/SKILL.md", root), "utf8");
  const tablePaths = [...table.matchAll(/^\| (migrations|auth|mail budget|core|deploy) \| (.+) \|$/gm)].flatMap((m) =>
    [...m[2].matchAll(/`([^`]+)`/g)].map((p) => [m[1], p[1].replace(/\*\*$/, "x.ts").replace(/\/$/, "/x.ts")]),
  );
  assert.ok(tablePaths.length >= 20, "table parsed");
  for (const [area, path] of tablePaths) assert.ok(riskyAreas([path]).includes(area), `${path} should be ${area}`);
  const owners = readFileSync(new URL(".github/CODEOWNERS", root), "utf8");
  const ownerPaths = [...owners.matchAll(/^\/(\S+)\s+@/gm)].map((m) => (m[1].endsWith("/") ? m[1] + "x.ts" : m[1]));
  assert.ok(ownerPaths.length >= 20, "CODEOWNERS parsed");
  for (const path of ownerPaths) assert.ok(riskyAreas([path]).length > 0, `${path} from CODEOWNERS should be risky`);
});

function issue(number, labels, { assigned = false, taking = false } = {}) {
  return {
    number,
    title: `Issue ${number}`,
    labels: labels.map((name) => ({ name })),
    assignees: assigned ? [{ login: OWNER }] : [],
    comments: taking ? [{ body: `Taking this: claude/${number}-x` }] : [],
  };
}

test("tickets: a finished PR waiting on the other agent frees its slot; parked tickets never count", () => {
  const rows = [
    classifyPr(pr(53, "claude/22-x", { labels: ["needs-review"] }), detail({ closes: [{ number: 22, state: "OPEN" }] }), "claude"),
    classifyPr(pr(87, "claude/86-x", { mergeStateStatus: "DIRTY" }), detail({ closes: [{ number: 86, state: "OPEN" }] }), "claude"),
  ];
  const issues = [
    issue(22, ["agent:claude"], { assigned: true, taking: true }),
    issue(86, ["agent:claude"], { assigned: true, taking: true }),
    issue(24, ["agent:claude", "blocked"], { assigned: true, taking: true }),
    issue(25, ["agent:claude", "ready-for-agent", "wave:1"]),
    issue(16, ["agent:claude", "ready-for-agent", "wave:4"]),
    issue(7, ["agent:claude", "ready-for-agent", "wave:2", "blocked"]),
    issue(99, ["agent:codex", "ready-for-agent"]),
  ];
  const t = classifyTickets(issues, rows, "claude", { 25: 0, 16: 1 }, "");
  assert.equal(t.slotsUsed, 1, "#22 is with codex, #86 needs my fix, #24 is parked");
  assert.deepEqual(t.inProgress.map((x) => [x.number, x.occupies]), [[22, false], [86, true]]);
  assert.deepEqual(t.queue.map((q) => q.number), [25], "#16 has an open blocker, #7 is labelled blocked, #99 is not mine");
  const phased = classifyTickets([...issues, issue(40, ["agent:claude", "ready-for-agent", "phase:0-harden"])], rows, "claude", {}, "phase:0-harden");
  assert.deepEqual(phased.queue.map((q) => q.number), [40], "the phase filters the queue only");
  assert.equal(phased.slotsUsed, 1, "a claimed ticket outside the phase still holds its slot");
});

test("the router picks fix-pr, then review-pr, then merge-pass, then pull-ticket, then nothing; paused wins", () => {
  const details = { pr_1: detail({ closes: [{ number: 11, state: "OPEN" }] }), pr_2: detail({ closes: [{ number: 12, state: "OPEN" }] }) };
  const issues = [issue(30, ["agent:claude", "ready-for-agent", "wave:1", "phase:0-harden"])];
  const both = buildBoard({
    me: "claude",
    prs: [pr(1, "claude/11-x", { mergeStateStatus: "DIRTY" }), pr(2, "codex/12-x", { labels: ["needs-review"] })],
    details,
    issues,
    blockedBy: {},
  });
  assert.deepEqual(both.step, { step: "fix-pr", pr: 1 });
  const review = buildBoard({ me: "claude", prs: [pr(2, "codex/12-x", { labels: ["needs-review"] })], details, issues, blockedBy: {} });
  assert.deepEqual(review.step, { step: "review-pr", pr: 2 });
  const merge = buildBoard({ me: "claude", prs: [pr(2, "codex/12-x")], details, issues, blockedBy: {} });
  assert.deepEqual(merge.step, { step: "merge-pass", pr: null });
  const pull = buildBoard({ me: "claude", prs: [], details: {}, issues, blockedBy: {} });
  assert.deepEqual(pull.step, { step: "pull-ticket", pr: 30 });
  const nothing = buildBoard({ me: "claude", prs: [], details: {}, issues: [], blockedBy: {} });
  assert.deepEqual(nothing.step, { step: "nothing", pr: null });
  const paused = buildBoard({ me: "claude", prs: [pr(1, "claude/11-x", { mergeStateStatus: "DIRTY" })], details, issues, blockedBy: {}, paused: true });
  assert.equal(paused.step.step, "paused");
  assert.deepEqual(both.waitingOnOwner, []);
});

test("waiting on owner lists every PR the owner holds", () => {
  const b = buildBoard({
    me: "claude",
    prs: [pr(53, "claude/22-x", { labels: ["needs-go", "approved-by:codex"] })],
    details: { pr_53: detail({ closes: [{ number: 22, state: "OPEN" }] }) },
    issues: [],
    blockedBy: {},
  });
  assert.deepEqual(b.waitingOnOwner, ["#53 comment go (labelled)"]);
  assert.equal(b.step.step, "nothing");
});
