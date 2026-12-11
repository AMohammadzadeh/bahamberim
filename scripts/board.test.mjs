import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { CONFIG_FILES, STALE_OWNER_DAYS, buildBoard, classifyPr, classifyTickets, deployStatus, goAreas, renderDeploy, renderOwner, renderText, riskyAreas } from "./board.mjs";
import { parseControlYaml, readControlPlane } from "./board-control.mjs";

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

function approvedDetail(options) {
  const d = detail(options);
  d.reviews.nodes.push({
    body: `[review round ${d.reviews.nodes.length + 1}] independent approval`,
    author: { login: OWNER }, commit: { oid: "0123456789abcdef" }, state: "COMMENTED",
  });
  return d;
}

test("risky areas follow the merge-pass table and ignore test files", () => {
  assert.deepEqual(riskyAreas(["src/lib/core/auth.ts", "src/lib/core/links.ts"]), ["auth", "core"]);
  assert.deepEqual(riskyAreas(["src/lib/core/links.test.ts"]), []);
  assert.deepEqual(riskyAreas([".github/workflows/ci.yml", "drizzle/0003_x.sql"]), ["migrations", "deploy"]);
  assert.deepEqual(riskyAreas(["src/components/x.tsx"]), []);
});

test("a go is needed for data, auth, mail budget and production config; deploy tooling is review-only", () => {
  assert.deepEqual(goAreas(["drizzle/0003_x.sql"]), ["migrations"]);
  assert.deepEqual(goAreas(["src/lib/session.ts", "src/lib/smtp.ts"]), ["auth", "mail budget"]);
  assert.deepEqual(goAreas(["liara.json", "docs/liara-deployment.md"]), ["production config"]);
  assert.deepEqual(goAreas([".github/workflows/ci.yml", "Dockerfile", "docker-compose.yml", "src/proxy.ts", "scripts/board.mjs"]), []);
  const workflow = classifyPr(pr(118, "claude/112-x", { labels: ["approved-by:codex"], files: [{ path: ".github/workflows/ci.yml" }] }), approvedDetail(), "claude");
  assert.deepEqual([workflow.state, workflow.next, workflow.risky, workflow.goFor], ["mergeable", "merge-pass", ["deploy"], []]);
  const schema = classifyPr(pr(60, "codex/61-x", { labels: ["approved-by:claude"], files: [{ path: "src/lib/db/schema.ts" }] }), approvedDetail(), "claude");
  assert.deepEqual([schema.state, schema.owner], ["needs go", "owner"]);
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
  assert.equal(open.owner, "codex");
  assert.equal(open.next, "fix-pr");
  assert.equal(open.threads.length, 1);
  assert.equal(open.threads[0].blocking, true);

  const answered = classifyPr(
    pr(54, "claude/24-x", { labels: ["needs-review"] }),
    detail({ threads: [{ body: "blocking: scrub the release", last: "fixed in 253671a" }], reviews: ["[review round 1] two blocking"] }),
    "codex",
  );
  assert.equal(answered.owner, "reviewer");
  assert.equal(answered.next, "review-pr");
  assert.match(answered.why, /round 2 by reviewer/);

  const approvedButOpen = classifyPr(
    pr(121, "codex/113-x", { labels: ["approved-by:claude"] }),
    approvedDetail({ threads: [{ body: "blocking: no way out of draft", last: "fixed in 39cb81b" }], reviews: ["[review round 1] a", "[review round 2] b"], comments: ["go"] }),
    "claude",
  );
  assert.deepEqual([approvedButOpen.owner, approvedButOpen.next], ["reviewer", "review-pr"], "the merge pass would fail on unresolved threads, so the reviewer resolves them first");
  assert.match(approvedButOpen.why, /approved but 1 answered thread unresolved/);
});

test("needs-review on a PR requires independent review; after two rounds it is still my re-check, not the owner's", () => {
  const first = classifyPr(pr(85, "codex/81-x", { labels: ["needs-review"] }), detail(), "claude");
  assert.deepEqual([first.owner, first.next], ["reviewer", "review-pr"]);
  assert.match(first.why, /round 1 by reviewer/);
  const third = classifyPr(
    pr(85, "codex/81-x", { labels: ["needs-review"] }),
    detail({ reviews: ["[review round 1] x", "[review round 2] y"] }),
    "claude",
  );
  assert.deepEqual([third.owner, third.next, third.state], ["reviewer", "review-pr", "needs review"]);
  assert.match(third.why, /re-check of the round 2 fixes by reviewer; only a new blocking finding escalates/);
});

test("a risky PR without independent approval needs review even without the label", () => {
  const r = classifyPr(pr(60, "codex/61-x", { files: [{ path: "src/lib/core/reminders.ts" }] }), detail(), "claude");
  assert.deepEqual([r.owner, r.next], ["reviewer", "review-pr"]);
  assert.match(r.why, /label needs-review/);
});

test("needs-go waits on the owner until a go comment by the owner exists", () => {
  const base = { labels: ["needs-go"] };
  const waiting = classifyPr(pr(53, "claude/22-x", base), detail(), "claude");
  assert.deepEqual([waiting.owner, waiting.next, waiting.state], ["owner", "owner", "needs go"]);
  const agentGo = classifyPr(pr(53, "claude/22-x", base), detail({ comments: [{ body: "go", author: { login: "someone-else" } }] }), "claude");
  assert.equal(agentGo.owner, "owner");
  const gone = classifyPr(pr(53, "claude/22-x", base), detail({ comments: ["Go ahead, merge it"] }), "claude");
  assert.deepEqual([gone.owner, gone.next, gone.go], ["merge", "merge-pass", 1]);
  const deploy = classifyPr(pr(70, "codex/62-x", { labels: ["approved-by:claude"], files: [{ path: "liara.json" }] }), approvedDetail(), "claude");
  assert.equal(deploy.state, "needs go");
  assert.match(deploy.why, /production config/);
});

test("approved risky PR with a stale needs-review label is mergeable; pending CI waits", () => {
  const stale = classifyPr(pr(110, "codex/72-x", { labels: ["needs-review", "approved-by:claude"], mergeStateStatus: "BEHIND", files: [{ path: "docs/liara-deployment.md" }] }), approvedDetail({ comments: ["go"] }), "claude");
  assert.deepEqual([stale.owner, stale.next], ["merge", "merge-pass"]);
  assert.match(stale.why, /behind main/);
  const wait = classifyPr(pr(102, "claude/94-x", { statusCheckRollup: pending }), detail(), "claude");
  assert.deepEqual([wait.owner, wait.next], ["ci", "wait"]);
  const draft = classifyPr(pr(49, "codex/phase-0", { isDraft: true }), detail(), "claude");
  assert.deepEqual([draft.owner, draft.next], ["claude", "implementer"]);
});

test("dependabot and unknown branches never stop at the owner: red CI or conflicts are my fix, blocked-only or behind is the merge pass", () => {
  const blocked = classifyPr(pr(73, "dependabot/github_actions/x", { labels: ["blocked"], mergeStateStatus: "BEHIND" }), detail({ closes: [] }), "claude");
  assert.deepEqual([blocked.owner, blocked.next, blocked.state], ["merge", "merge-pass", "mergeable"]);
  assert.match(blocked.why, /behind main/);
  const failing = classifyPr(pr(78, "dependabot/npm_and_yarn/y", { statusCheckRollup: red }), detail({ closes: [] }), "codex");
  assert.deepEqual([failing.owner, failing.next, failing.state], ["codex", "fix-pr", "needs fix"]);
  assert.match(failing.why, /CI failed/);
  const dirty = classifyPr(pr(79, "dependabot/npm_and_yarn/z", { mergeStateStatus: "DIRTY" }), detail({ closes: [] }), "claude");
  assert.deepEqual([dirty.owner, dirty.next], ["claude", "fix-pr"]);
  assert.match(dirty.why, /conflicts.*dependabot branch/);
  const ok = classifyPr(pr(107, "dependabot/npm_and_yarn/x"), detail({ closes: [] }), "claude");
  assert.equal(ok.next, "merge-pass");
  const unknown = classifyPr(pr(3, "t3/integrate", {}), detail({ closes: [] }), "claude");
  assert.deepEqual([unknown.owner, unknown.next, unknown.state], ["claude", "fix-pr", "unknown branch"]);
  assert.match(unknown.why, /adopt it or mark it superseded/);
  const board = buildBoard({ me: "claude", prs: [pr(79, "dependabot/npm_and_yarn/z", { mergeStateStatus: "DIRTY" })], details: { pr_79: detail({ closes: [] }) }, issues: [], blockedBy: {} });
  assert.deepEqual([board.step.step, board.step.pr], ["fix-pr", 79], "the router sends me to fix a dependabot PR");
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
  // GO_REQUIRED mirrors the "needs an owner go" paragraph under the table: its backticked paths need a go, the "rest of the deploy row" ones do not
  const goParagraph = table.match(/^A PR \*\*needs an owner go\*\*.*$/m)[0];
  const [goHalf, rest] = goParagraph.split("The rest of the deploy row");
  const noGoHalf = rest.split("This paragraph is the source")[0];
  const goPaths = [...goHalf.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
  const noGoPaths = [...noGoHalf.matchAll(/`([^`]+)`/g)].map((m) => m[1]).map((p) => p.replace(/\*\*$/, "x.yml"));
  assert.ok(goPaths.length >= 4 && noGoPaths.length >= 3, "go paragraph parsed");
  for (const p of goPaths) assert.ok(goAreas([p]).length > 0, `${p} needs a go per merge-pass §2`);
  for (const p of noGoPaths) assert.equal(goAreas([p]).length, 0, `${p} needs no go per merge-pass §2`);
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
  assert.deepEqual(t.queue.map((q) => q.number), [25, 99], "legacy labels do not partition ready tickets");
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
  assert.deepEqual([both.step.step, both.step.pr, both.step.why], ["fix-pr", 1, "conflicts with main"]);
  const review = buildBoard({ me: "claude", prs: [pr(2, "codex/12-x", { labels: ["needs-review"] })], details, issues, blockedBy: {} });
  assert.deepEqual([review.step.step, review.step.pr], ["review-pr", 2]);
  const merge = buildBoard({ me: "claude", prs: [pr(2, "codex/12-x")], details, issues, blockedBy: {} });
  assert.deepEqual([merge.step.step, merge.step.pr, merge.step.why], ["merge-pass", null, "#2 can merge"]);
  const pull = buildBoard({ me: "claude", prs: [], details: {}, issues, blockedBy: {} });
  assert.deepEqual([pull.step.step, pull.step.pr], ["pull-ticket", 30]);
  const nothing = buildBoard({ me: "claude", prs: [], details: {}, issues: [], blockedBy: {} });
  assert.deepEqual([nothing.step.step, nothing.step.pr, nothing.step.why], ["nothing", null, "shared queue is empty"]);
  const paused = buildBoard({ me: "claude", prs: [pr(1, "claude/11-x", { mergeStateStatus: "DIRTY" })], details, issues, blockedBy: {}, paused: true });
  assert.equal(paused.step.step, "paused");
  assert.deepEqual(both.waitingOnOwner, []);
});

test("the owner's items are sentences that say what is stuck and what to do; only go, info and paused reach them", () => {
  const b = buildBoard({
    me: "claude",
    prs: [
      pr(53, "claude/22-x", { labels: ["needs-go", "approved-by:codex"] }),
      pr(60, "codex/61-x", { labels: ["approved-by:claude"], files: [{ path: "drizzle/0003_x.sql" }] }),
      pr(85, "codex/81-x", { labels: ["needs-info"] }),
      pr(73, "dependabot/github_actions/x", { labels: ["blocked"], mergeStateStatus: "BEHIND" }),
      pr(3, "t3/integrate"),
      pr(77, "t3/old-integration", { labels: ["blocked"] }),
    ],
    details: {
      pr_53: approvedDetail({ closes: [{ number: 22, state: "OPEN" }] }),
      pr_60: approvedDetail({ closes: [{ number: 61, state: "OPEN" }] }),
      pr_85: detail({ closes: [{ number: 81, state: "OPEN" }], comments: ["Which domain should the staging site use?"] }),
      pr_73: detail({ closes: [], comments: ["Merge-pass line 4: this branch is BEHIND main."] }),
      pr_3: detail({ closes: [] }),
      pr_77: detail({ closes: [], comments: ["Superseded by #117."] }),
    },
    issues: [],
    blockedBy: {},
    paused: true,
    pausedBy: 44,
    humanIssues: [{ number: 119, title: "Add STAGING_* secrets" }],
    questionIssues: [{ number: 90, title: "Which domain?" }],
  });
  assert.equal(b.prs.find((p) => p.number === 73).state, "mergeable", "a dependabot PR labelled blocked for being behind is not superseded: the merge pass updates it");
  const major = classifyPr(pr(78, "dependabot/npm_and_yarn/major", { labels: ["blocked"] }), detail({ closes: [], comments: ["Tracked in #140."] }), "claude");
  assert.equal(major.state, "superseded", "a major bump an agent tracked in an issue and could not close");
  assert.equal(b.prs.find((p) => p.number === 77).state, "superseded");
  assert.deepEqual(b.ownerItems.map((i) => i.number), [44, 53, 60, 77, 85, 90], "dependabot and unknown branches are not the owner's unless marked superseded");
  const text = renderOwner(b);
  assert.match(text, /6 things wait on you/);
  assert.match(text, /PR #53 \(PR 53\) introduces something the merge pass named/);
  assert.match(text, /Recommended: Say go: independent review found nothing blocking/);
  assert.match(text, /PR #60 \(PR 60\) changes migrations and waits for your go/);
  assert.equal(text.match(/independent review found nothing blocking/g).length, 2);
  assert.match(text, /PR #77 \(PR 77\) is finished with .* only you can close it\.\n\s+Do: Run: gh pr close 77/);
  assert.match(text, /Issue #90 \(Which domain\?\) has a question only you can answer/);
  assert.match(text, /gh issue edit 90 --remove-label needs-info/);
  assert.match(b.waitingOnOwner[1], /^PR #53 .* waits for your go\. Read "Risks/, "the text board's owner line carries the action too");
  assert.match(text, /comment the single word go/);
  assert.match(text, /Its last comment asks: "Which domain should the staging site use\?"/);
  assert.match(text, /gh pr edit 85 --remove-label needs-info/);
  assert.match(text, /gh issue edit 44 --remove-label paused/);
  assert.match(text, /Issues only you can do \(1\)/);
  for (const forbidden of [/checklist/i, /line \d/, /approved-by/, /changes-requested/, /needs-review/, /needs-go/, /\bDIRTY\b/, /\bBEHIND\b/]) {
    assert.doesNotMatch(text, forbidden, `owner text must not say ${forbidden}`);
  }
  assert.equal(b.step.step, "paused");
  const empty = renderOwner(buildBoard({ me: "claude", prs: [], details: {}, issues: [], blockedBy: {} }));
  assert.match(empty, /^Nothing waits on you/);
});

test("a stale owner decision closes the same queue for all sessions", () => {
  const now = Date.parse("2026-11-05T09:00:00Z");
  const old = new Date(now - (STALE_OWNER_DAYS + 1) * 86_400_000).toISOString();
  const fresh = new Date(now - 3_600_000).toISOString();
  const issues = [issue(30, ["agent:claude", "ready-for-agent", "wave:1", "phase:0-harden"])];
  const details = { pr_5: detail({ closes: [{ number: 15, state: "OPEN" }] }) };
  const stale = buildBoard({ me: "claude", prs: [pr(5, "claude/15-x", { labels: ["needs-go"], updatedAt: old })], details, issues, blockedBy: {}, now });
  assert.equal(stale.step.step, "nothing");
  assert.match(stale.step.why, /queue closed: PR #5 has waited on the owner for 3 days/);
  assert.equal(stale.prs[0].idleDays, 3);
  const theirs = buildBoard({ me: "codex", prs: [pr(5, "claude/15-x", { labels: ["needs-go"], updatedAt: old })], details, issues: [issue(30, ["agent:codex", "ready-for-agent", "wave:1", "phase:0-harden"])], blockedBy: {}, now });
  assert.equal(theirs.step.step, "nothing");
  const recent = buildBoard({ me: "claude", prs: [pr(5, "claude/15-x", { labels: ["needs-go"], updatedAt: fresh })], details, issues, blockedBy: {}, now });
  assert.equal(recent.step.step, "pull-ticket");
});

test("the text board groups PRs by who acts, says what to do in words, and ends with the next line and its reason", () => {
  const now = Date.parse("2026-11-05T09:00:00Z");
  const details = {
    pr_1: detail({ closes: [{ number: 11, state: "OPEN" }] }),
    pr_2: detail({ closes: [{ number: 12, state: "OPEN" }] }),
    pr_3: detail({ closes: [{ number: 13, state: "OPEN" }] }),
    pr_4: detail({ closes: [{ number: 14, state: "OPEN" }] }),
  };
  const board = buildBoard({
    me: "claude",
    prs: [
      pr(1, "claude/11-x", { title: "Fix the thing", mergeStateStatus: "DIRTY", updatedAt: new Date(now - 2 * 86_400_000).toISOString() }),
      pr(2, "codex/12-x", { title: "Their risky change", labels: ["needs-review"], files: [{ path: "src/lib/core/auth.ts" }] }),
      pr(3, "claude/13-x", { title: "Waits for go", labels: ["needs-go"] }),
      pr(4, "codex/14-x", { title: "Their broken one", statusCheckRollup: red }),
    ],
    details,
    issues: [],
    blockedBy: {},
    now,
    refreshed: ["main at 422cd89, already current"],
  });
  const text = renderText(board);
  assert.match(text, /^main at 422cd89, already current\n\nBoard for claude\n/);
  assert.match(text, /Implementation:\n {2}#1 {4}Fix the thing\n {8}fix: conflicts with main {2}\(idle 2d\)/);
  assert.match(text, /#4 {4}Their broken one\n {8}fix: CI failed on head {2}\(CI red\)\n\nIndependent review:\n {2}#2 {4}Their risky change\n {8}review: round 1 by reviewer {2}\(risky: auth, core\)/);
  assert.match(text, /Waiting on the owner:\n {2}#3 {4}Waits for go\n {8}go needed for what the needs-go comment names/);
  assert.match(text, /\nTickets: 0 of 2 slots used\.\nQueue: empty\.\n\nnext: fix-pr #1 {2}\(conflicts with main\)\nwaiting on owner: PR #3/);
  assert.doesNotMatch(text, /finish: finish/);
});

test("deploy: user-visible PRs since the last deploy-v tag say deploy now; tooling-only says not worth it; migrations and config are called out", () => {
  const now = Date.parse("2026-11-05T09:00:00Z");
  const last = { tag: "deploy-v25", date: "2026-11-01T21:39:59Z" };
  const ship = deployStatus({
    last,
    mainCi: "green",
    now,
    merged: [
      { number: 117, title: "Split /next", files: ["scripts/board.mjs", ".agents/skills/next/SKILL.md"] },
      { number: 140, title: "Suggest installing the app", files: ["src/components/install-prompt.tsx", "src/lib/install-prompt.test.ts"] },
      { number: 150, title: "Add a column", files: ["drizzle/0007_x.sql", "src/lib/db/schema.ts", "src/lib/config.ts"] },
    ],
  });
  assert.equal(ship.verdict, "deploy now");
  assert.deepEqual(ship.visible.map((m) => m.number), [140, 150]);
  assert.deepEqual(ship.internal.map((m) => m.number), [117]);
  assert.equal(ship.migration, true);
  assert.deepEqual(ship.variables.map((m) => m.number), [150]);
  const text = renderDeploy(ship);
  assert.match(text, /^Deploy now: 2 user-visible changes since deploy-v25 \(3 days ago\):\n {2}#140 Suggest installing the app\n {2}#150 Add a column\n {2}plus 1 internal \(#117\)/);
  assert.match(text, /a database migration is included.*#150 touched configuration/);
  assert.match(text, /Do: tell Codex "deploy main"/);

  const tooling = deployStatus({ last, mainCi: "green", now, merged: [{ number: 117, title: "Split /next", files: ["scripts/board.mjs"] }] });
  assert.equal(tooling.verdict, "nothing for users yet");
  assert.match(renderDeploy(tooling), /^Deploy: not worth it yet\. 1 PR merged since deploy-v25 \(3 days ago\), all internal/);

  const none = deployStatus({ last, mainCi: "green", now, merged: [] });
  assert.match(renderDeploy(none), /^Deploy: nothing to deploy/);

  const red = deployStatus({ last, mainCi: "red", now, merged: [{ number: 140, title: "x", files: ["src/a.tsx"] }] });
  assert.equal(red.verdict, "wait");
  assert.match(renderDeploy(red), /^Deploy: wait, CI on main is red\. 1 user-visible change/);
  assert.match(renderDeploy(red), /No migration and no new variable: a plain redeploy/);
});

test("the owner view ends with the deploy section when the board carries one", () => {
  const deploy = deployStatus({ last: null, mainCi: "green", merged: [] });
  const board = buildBoard({ me: "claude", prs: [], details: {}, issues: [], blockedBy: {}, deploy });
  assert.match(renderOwner(board), /Nothing waits on you\.[^\n]*\n\nDeploy: nothing to deploy\. Production already has everything on main since the first commit/);
});

test("CONFIG_FILES is the file list of merge-pass section 2, external-integration check 2", () => {
  const skill = readFileSync(new URL("../.agents/skills/merge-pass/SKILL.md", import.meta.url), "utf8");
  const line = skill.split("\n").find((l) => l.includes("--name-only | grep -E '^(") && l.includes("config"));
  assert.ok(line, "merge-pass check 2 grep line not found");
  const listed = line.match(/grep -E '\^\(([^)]+)\)\$'/)[1].split("|").map((p) => p.replace(/\\/g, ""));
  assert.ok(listed.length >= 3);
  for (const path of listed) assert.ok(CONFIG_FILES.test(path), `${path} is in merge-pass check 2 but not in CONFIG_FILES`);
  const inCode = CONFIG_FILES.source.replace(/^\^\(|\)\$$/g, "").split("|").map((p) => p.replace(/\\/g, ""));
  assert.deepEqual(inCode.sort(), listed.sort());
});

const controlFixtures = new URL("./fixtures/control-plane/", import.meta.url);
const boardInput = (overrides = {}) => ({ me: "codex", prs: [], details: {}, issues: [issue(30, ["agent:codex", "ready-for-agent", "phase:0-harden"])], blockedBy: {}, ...overrides });
const mergeInput = (control) => boardInput({ control, prs: [pr(1, "codex/1-x")], details: { pr_1: detail() } });
function absentControl(t, labels = []) {
  const root = mkdtempSync(join(tmpdir(), "board-control-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  return readControlPlane(labels, join(root, "absent"));
}

test("no folder and no label preserves the legacy text except Mode", (t) => {
  const board = buildBoard(boardInput({ issues: [], control: absentControl(t) }));
  assert.equal(renderText(board), "Board for codex\nMode: none (control plane absent)\n\nNo open PRs.\n\nTickets: 0 of 2 slots used.\nQueue: empty.\n\nnext: nothing  (shared queue is empty)\nwaiting on owner: nothing");
  const control = absentControl(t);
  assert.equal(buildBoard(mergeInput(control)).step.step, "merge-pass");
  assert.equal(buildBoard(boardInput({ control })).step.step, "pull-ticket");
  const deploy = deployStatus({ last: null, merged: [{ number: 1, files: ["src/app/page.tsx"] }], mainCi: "green" });
  assert.deepEqual(buildBoard(boardInput({ control, deploy })).deploy, deploy);
});

test("freeze shows the queue but blocks pull, merge and deploy from file policy", () => {
  const control = readControlPlane(["mode:freeze"], controlFixtures);
  assert.equal(control.mode, "freeze");
  const pull = buildBoard(boardInput({ control }));
  assert.equal(pull.tickets.queue[0].number, 30);
  assert.deepEqual(pull.step, { step: "nothing", pr: null, why: "mode freeze" });
  const merge = buildBoard(mergeInput(control));
  assert.equal(merge.prs[0].next, "wait");
  assert.equal(merge.step.step, "wait");
  assert.equal(merge.step.why, "mode freeze");
  const deploy = deployStatus({ last: null, merged: [{ number: 1, files: ["src/app/page.tsx"] }], mainCi: "green" });
  assert.equal(renderDeploy(buildBoard(boardInput({ control, deploy })).deploy), "Deploy: nothing to deploy (mode freeze).");
  const normal = readControlPlane(["mode:normal"], controlFixtures);
  assert.equal(buildBoard(mergeInput(normal)).step.step, "merge-pass");
  assert.equal(buildBoard(boardInput({ control: normal })).step.step, "pull-ticket");
});

for (const [name, labels, reason] of [
  ["folder present without a mode label", [], /^INVALID \(no mode label on the roadmap issue\)$/],
  ["two mode labels", ["mode:normal", "mode:freeze"], /multiple mode labels/],
  ["unknown mode", ["mode:surprise"], /unknown mode surprise/],
  ["label without folder", ["mode:freeze"], /without control-plane folder/],
]) {
  test(`${name} fails closed for every merge, pull and deploy recommendation`, (t) => {
    const control = name === "label without folder" ? absentControl(t, labels) : readControlPlane(labels, controlFixtures);
    assert.match(control.mode, /^INVALID/);
    assert.match(control.mode, reason);
    const merge = buildBoard(mergeInput(control));
    assert.equal(merge.step.step, "nothing");
    assert.equal(merge.prs[0].next, "nothing");
    assert.equal(merge.step.why, control.mode);
    assert.deepEqual(buildBoard(boardInput({ control })).step, { step: "nothing", pr: null, why: control.mode });
    const deploy = deployStatus({ last: null, merged: [], mainCi: "green" });
    assert.equal(renderDeploy(buildBoard(boardInput({ control, deploy })).deploy), `Deploy: nothing to deploy (${control.mode}).`);
    const fix = buildBoard({ ...mergeInput(control), prs: [pr(1, "codex/1-x", { mergeStateStatus: "DIRTY" })] });
    assert.equal(fix.step.step, "fix-pr");
    const review = buildBoard({ ...mergeInput(control), prs: [pr(1, "claude/1-x", { labels: ["needs-review"] })] });
    assert.equal(review.step.step, "review-pr");
  });
}

test("priority:now sorts before wave and number, preserving ordering inside each group", () => {
  const tickets = [
    issue(1, ["wave:1"]), issue(4, ["wave:3", "priority:now"]),
    issue(3, ["wave:2", "priority:now"]), issue(2, ["wave:2", "priority:now"]),
    issue(5, ["wave:2"]),
  ].map((i) => ({ ...i, labels: [...i.labels, ...["agent:codex", "ready-for-agent", "phase:0-harden"].map((name) => ({ name }))] }));
  const board = buildBoard(boardInput({ issues: tickets }));
  assert.deepEqual(board.tickets.queue.map((q) => q.number), [2, 3, 4, 1, 5]);
  assert.equal(board.step.pr, 2);
  assert.match(renderText(board), /Queue: #2 \(now, wave:2\), #3 \(now, wave:2\), #4 \(now, wave:3\), #1 \(wave:1\), #5 \(wave:2\)/);
});

test("parser accepts scalar maps and comments and rejects unsupported YAML", () => {
  assert.deepEqual(parseControlYaml("area:loop: # comment\n  owner_role: technical # comment\n  agent_label: agent:codex\n  review_model: claude\n"), { "area:loop": { owner_role: "technical", agent_label: "agent:codex", review_model: "claude" } });
  for (const input of ['a:\n  b: "x"', "a:\n  b: 'x'", "a:\n  b:\n    c: d", "a:\n  b: [x]", "a:\n  b: {x: y}", "a:\n  - x", "a:\n  b: |\n    text", "a:\n  b: &x y", "a:\n  b: *x", "a:\n  b: !str x", "a:\n  b: x\n  b: y", "a:\n  b: x\na:\n  c: y", "a:\n\tb: x", "a: x", "a:\n  b: c: d"]) {
    assert.throws(() => parseControlYaml(input), /two-level/);
  }
});

test("unreadable files, unknown keys and invalid policy values make the mode INVALID", (t) => {
  const root = mkdtempSync(join(tmpdir(), "board-control-"));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  const directory = join(root, "control-plane");
  mkdirSync(directory);
  assert.match(readControlPlane(["mode:normal"], directory).mode, /INVALID.*modes.yml/);
  const modes = readFileSync(new URL("modes.yml", controlFixtures), "utf8");
  for (const value of [modes + "  typo: all\n", modes.replace("pull: all", "pull: yes"), modes.replace("  merge: all\n", ""), modes + "third:\n  pull: all\n"]) {
    writeFileSync(join(directory, "modes.yml"), value);
    assert.match(readControlPlane(["mode:normal"], directory).mode, /^INVALID/);
  }
  writeFileSync(join(directory, "modes.yml"), modes);
  writeFileSync(join(directory, "modes.yml"), modes.replace("merge: all", "merge: low-risk"));
  const control = readControlPlane(["mode:normal"], directory);
  assert.equal(buildBoard(mergeInput(control)).step.step, "merge-pass");
  const risky = buildBoard({ ...mergeInput(control), details: { pr_1: approvedDetail() }, prs: [pr(1, "codex/1-x", { files: [{ path: "src/lib/core/links.ts" }], labels: ["approved-by:claude"] })] });
  assert.equal(risky.prs[0].next, "wait");
  assert.equal(risky.step.step, "wait");
});

test("one queue across legacy assignments, unlabelled work and active PRs", () => {
  const ready = ["ready-for-agent", "phase:0-harden"];
  const issues = [issue(1, ready), issue(2, [...ready, "agent:claude"]), issue(3, ready)];
  const board = buildBoard({ me: "codex", issues, prs: [pr(8, "work/1-test", { mergeStateStatus: "DIRTY" })], details: { pr_8: detail() } });
  assert.deepEqual(board.tickets.queue.map(t => t.number), [2, 3]);
  assert.equal(board.step.step, "fix-pr");
  assert.equal(board.prs[0].state, "needs fix");
});

test("only an independent review on the current head clears review", () => {
  const change = pr(7, "work/7-test", { files: [{ path: "src/lib/core/auth.ts" }], labels: ["approved-by:claude"] });
  const evidence = detail({ reviews: ["[review round 1] independent approval"] });
  const review = evidence.reviews.nodes[0];
  review.commit = { oid: change.headRefOid };
  review.state = "COMMENTED";
  const state = () => classifyPr(change, evidence, "primary").state;
  assert.equal(state(), "needs go");
  review.author.login = "outsider";
  assert.equal(state(), "needs review");
  review.author.login = OWNER;
  review.state = "DISMISSED";
  assert.equal(state(), "needs review");
  review.state = "COMMENTED";
  change.headRefOid = "different";
  assert.equal(state(), "needs review");
});

test("a review escalation waits for the owner even when approval is missing", () => {
  const change = pr(9, "work/9-test", { labels: ["needs-info"], files: [{ path: "src/lib/core/auth.ts" }] });
  const result = classifyPr(change, detail({ reviews: ["[review round 1] changes requested"] }), "primary");
  assert.equal(result.state, "needs info");
});

test("legacy claims share the cap and human prerequisites stay out of the queue", () => {
  const ready = ["ready-for-agent", "phase:0-harden"];
  const taken = { assigned: true, taking: true };
  const issues = [issue(1, ["agent:codex"], taken), issue(2, ["agent:claude"], taken),
    issue(3, [...ready, "ready-for-human"]), issue(4, ready)];
  const board = buildBoard({ me: "primary", prs: [], details: {}, issues });
  assert.equal(board.tickets.slotsUsed, 2);
  assert.deepEqual(board.tickets.queue.map(t => t.number), [4]);
  assert.equal(board.step.step, "nothing");
});

test("legacy approvals and risky dependency updates require fresh evidence", () => {
  const legacy = pr(1, "claude/1-test", { labels: ["approved-by:codex"] });
  assert.equal(classifyPr(legacy, detail(), "primary").next, "review-pr");
  const bot = pr(2, "dependabot/actions", { files: [{ path: ".github/workflows/ci.yml" }] });
  assert.equal(classifyPr(bot, detail({ closes: [] }), "primary").next, "review-pr");
  assert.equal(classifyPr(bot, approvedDetail({ closes: [] }), "primary").next, "merge-pass");
  bot.files = [{ path: "liara.json" }];
  assert.equal(classifyPr(bot, approvedDetail({ closes: [] }), "primary").state, "needs go");
});
