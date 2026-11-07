// The loop's one view of GitHub state. No dependencies. Read by the next, fix-pr, review-pr,
// merge-pass and pull-ticket skills (.agents/skills/*), so every step sees the same facts.
//
//   node scripts/board.mjs --me claude          # text board for Claude Code
//   node scripts/board.mjs --me codex           # text board for Codex
//   node scripts/board.mjs --me claude --json   # the same as JSON
//   node scripts/board.mjs --me claude --pr 54  # one PR with its unresolved threads (ids for replies)
//   node scripts/board.mjs --owner              # only what waits on the owner, as plain sentences, plus
//                                               # what a deploy would ship and whether one is worth doing
//   node scripts/board.mjs --deploy             # only the deploy part
//   node scripts/board.mjs --me claude --refresh # first fetch (with a retry), prune and GC worktrees, ff main
//
// Mode: roadmap mode:* labels select control-plane/modes.yml; no folder and no label means none (control plane absent).
// With the folder present, exactly one mode label is required.
// Invalid control-plane state blocks merge, deploy and pull; freeze follows the file's policy.
// priority:now leads the queue (then wave/number). --json also echoes control-plane/routing.yml.
// Both YAML files use two-level unquoted scalar maps only; unknown keys or other YAML structures are errors.
//
// gh calls: open PRs, one GraphQL query for their threads/reviews/comments/closing issues, my open
// issues, the paused label, and the blocker count of the first three queue tickets. The pure part,
// buildBoard(), is tested in scripts/board.test.mjs over the shapes those calls return.

import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { gc, git } from "./worktree-gc.mjs";
import { controlDeploy, controlReason, invalidControl, readControlPlane } from "./board-control.mjs";

export const REPO = { owner: "AMohammadzadeh", name: "bahamberim" };
export const OWNER_LOGIN = "AMohammadzadeh";
export const CAP = 2; // tickets in progress per agent (AGENTS.md rule 1)
// A PR of mine that has waited on the owner this long with no activity closes my queue: finished work
// piles up faster than the owner can read it, so the tick works the queue instead of pulling a ticket.
export const STALE_OWNER_DAYS = 2;
export const REQUIRED_CHECKS = ["checks", "e2e"];
export const DEFAULT_PHASE = "phase:0-harden";

// The risky-path table of .agents/skills/merge-pass/SKILL.md section 2, as code. .github/CODEOWNERS
// lists the same paths; board.test.mjs fails when either file names a path this list misses.
export const RISKY = [
  ["migrations", /^(drizzle\/|drizzle\.config\.ts$|src\/lib\/db\/schema\.ts$)/],
  ["auth", /^src\/(lib\/core\/(auth|credentials|throttle)\.ts|lib\/session\.ts|app\/actions\/(auth|password-auth)\.ts)$/],
  ["mail budget", /^src\/lib\/(smtp|push-sender)\.ts$/],
  ["core", /^src\/lib\/core\//],
  ["deploy", /^(liara\.json$|Dockerfile$|Caddyfile$|docker-compose\.yml$|docker-compose\.staging\.yml$|deploy\.env\.example$|src\/proxy\.ts$|\.github\/workflows\/|docs\/liara-deployment\.md$)/],
];
// The subset of risky paths that also needs an owner `go` before merging (AGENTS.md rule 6): data, auth,
// the mail budget and production configuration. Deploy tooling (Dockerfile, compose, proxy, workflows)
// is cross-reviewed but needs no go.
export const GO_REQUIRED = [
  ["migrations", RISKY[0][1]],
  ["auth", RISKY[1][1]],
  ["mail budget", RISKY[2][1]],
  ["production config", /^(liara\.json$|Caddyfile$|deploy\.env\.example$|docs\/liara-deployment\.md$)/],
];
export const GO = /^go\b/i; // an owner comment whose first word is "go"
export const PR_URL = (n) => `https://github.com/${REPO.owner}/${REPO.name}/pull/${n}`;

export function agentOf(headRefName, authorLogin) {
  if (headRefName.startsWith("claude/")) return "claude";
  if (headRefName.startsWith("codex/")) return "codex";
  if (headRefName.startsWith("dependabot/") || authorLogin === "app/dependabot") return "dependabot";
  return "other";
}

function areasOf(table, paths) {
  const areas = [];
  for (const [area, re] of table) {
    if (paths.some((p) => re.test(p) && !/\.test\.tsx?$/.test(p))) areas.push(area);
  }
  return areas;
}

export const riskyAreas = (paths) => areasOf(RISKY, paths);
const daysSince = (iso, now) => Math.floor((now - Date.parse(iso)) / 86_400_000);
export const goAreas = (paths) => areasOf(GO_REQUIRED, paths);

const FAILED = new Set(["FAILURE", "CANCELLED", "TIMED_OUT", "ACTION_REQUIRED", "STARTUP_FAILURE"]);

function ciStatus(rollup) {
  const result = {};
  for (const name of REQUIRED_CHECKS) {
    const runs = rollup.filter((c) => c.name === name);
    if (runs.length === 0) result[name] = "MISSING";
    else if (runs.some((c) => c.conclusion === "SUCCESS")) result[name] = "SUCCESS";
    else if (runs.some((c) => c.status && c.status !== "COMPLETED")) result[name] = "PENDING";
    else if (runs.some((c) => FAILED.has(c.conclusion))) result[name] = "FAILURE";
    else result[name] = "MISSING"; // skipped or neutral: the required check has not run
  }
  const values = Object.values(result);
  const summary = values.every((v) => v === "SUCCESS") ? "green" : values.includes("FAILURE") ? "red" : "pending";
  return { ...result, summary };
}

function threadsOf(detail) {
  return (detail?.reviewThreads?.nodes ?? [])
    .filter((t) => !t.isResolved)
    .map((t) => {
      const first = t.comments?.nodes?.[0] ?? {};
      const last = t.last?.nodes?.[0] ?? first;
      return {
        id: t.id,
        databaseId: first.databaseId,
        path: first.path,
        body: (first.body ?? "").split("\n")[0].slice(0, 120),
        blocking: /^blocking:/i.test(first.body ?? ""),
        answered: /^fixed in\b/i.test(last.body ?? ""),
      };
    });
}

/** Decide one PR's state, its owner and the skill that moves it. Pure. */
export function classifyPr(pr, detail, me, now = Date.now()) {
  const labels = pr.labels.map((l) => l.name);
  const has = (l) => labels.includes(l);
  const by = agentOf(pr.headRefName, pr.author?.login);
  const other = by === "claude" ? "codex" : by === "codex" ? "claude" : null;
  const ci = ciStatus(pr.statusCheckRollup ?? []);
  const threads = threadsOf(detail);
  const open = threads.filter((t) => !t.answered);
  const rounds = (detail?.reviews?.nodes ?? []).filter((r) => /^\[review round/.test(r.body ?? "")).length;
  const go = (detail?.comments?.nodes ?? []).filter((c) => c.author?.login === OWNER_LOGIN && GO.test((c.body ?? "").trim())).length;
  const closes = (detail?.closingIssuesReferences?.nodes ?? []).map((n) => ({ number: n.number, state: n.state }));
  const closesOpen = closes.some((c) => c.state === "OPEN");
  const paths = (pr.files ?? []).map((f) => f.path);
  const risky = riskyAreas(paths);
  const goFor = goAreas(paths);
  const approved = other ? has(`approved-by:${other}`) : false;
  const needsGo = has("needs-go") || goFor.length > 0;
  const idleDays = pr.updatedAt ? daysSince(pr.updatedAt, now) : 0;

  const fix = [];
  if (pr.mergeStateStatus === "DIRTY" || pr.mergeable === "CONFLICTING") fix.push("conflicts with main");
  if (ci.summary === "red") fix.push("CI failed on head");
  if (has("changes-requested")) fix.push("changes-requested");
  if (open.length) fix.push(`${open.length} unanswered thread${open.length > 1 ? "s" : ""}`);
  if (by !== "dependabot" && by !== "other" && !closesOpen) fix.push(closes.length ? "its Closes issue is closed" : "no Closes #<open issue>");
  if (has("blocked") && fix.length === 0 && by !== "dependabot" && by !== "other") fix.push("blocked by the merge pass (read its last comment)");
  // a dependabot or foreign PR an agent marked blocked with a "Superseded by" / "Tracked in" comment is one
  // it was not allowed to close (merge-pass §3b, fix-pr §2); a bare blocked label is just stale
  const lastComment = ((detail?.comments?.nodes ?? []).at(-1)?.body ?? "").split("\n")[0].slice(0, 160) || null;
  const superseded = (by === "dependabot" || by === "other") && has("blocked") && fix.length === 0 && /^(superseded by|tracked in)\b/i.test(lastComment ?? "");

  // Precedence is the order of the state table in docs/agents/issue-tracker.md. Only "needs info",
  // "needs go", "superseded" and "paused" stop at the owner; everything else names an agent and a skill.
  const route = (state, owner, next, why) => ({ state, owner, next, why });
  const routed =
    superseded ? route("superseded", "owner", "owner", "an agent marked it superseded and could not close it")
    : by === "dependabot"
      ? fix.length ? route("needs fix", me, "fix-pr", `${fix.join(", ")}; merge main into the dependabot branch (fix-pr §2)`)
        : ci.summary !== "green" ? route("ci running", "ci", "wait", "wait for checks")
        : route("mergeable", "merge", "merge-pass", `dependabot rules in merge-pass §3b${pr.mergeStateStatus === "BEHIND" ? "; behind main (update-branch)" : ""}`)
    : by === "other" ? route("unknown branch", me, "fix-pr", "branch prefix is neither claude/ nor codex/: adopt it or mark it superseded (fix-pr §2)")
    : fix.length ? route("needs fix", by, "fix-pr", fix.join(", "))
    : pr.isDraft ? route("draft", by, "implementer", "finish and mark ready")
    : has("needs-review") && !approved
      ? route("needs review", other, "review-pr", rounds >= 2 ? `re-check of the round ${rounds} fixes by ${other}; only a new blocking finding escalates` : `round ${rounds + 1} by ${other}`)
    : risky.length && !approved ? route("needs review", other, "review-pr", `risky (${risky.join(", ")}) without approved-by:${other}; label needs-review`)
    : approved && threads.length ? route("needs review", other, "review-pr", `approved but ${threads.length} answered thread${threads.length > 1 ? "s" : ""} unresolved: re-check and resolve`)
    : has("needs-info") ? route("needs info", "owner", "owner", "a question for the owner is open on the PR")
    : needsGo && go === 0 ? route("needs go", "owner", "owner", `go needed for ${goFor.length ? goFor.join(", ") : "what the needs-go comment names"}`)
    : ci.summary !== "green" ? route("ci running", "ci", "wait", "wait for checks")
    : route("mergeable", "merge", "merge-pass", [approved ? `approved-by:${other}` : "not risky", go ? "go given" : null, pr.mergeStateStatus === "BEHIND" ? "behind main (update-branch)" : null].filter(Boolean).join(", "));

  return {
    ...routed,
    goFor,
    number: pr.number,
    title: pr.title,
    by,
    reviewer: other,
    draft: pr.isDraft,
    labels,
    head: (pr.headRefOid ?? "").slice(0, 7),
    mergeable: pr.mergeable,
    mergeState: pr.mergeStateStatus,
    ci,
    risky,
    needsGo,
    go,
    rounds,
    approved,
    closes,
    threads,
    lastComment,
    idleDays,
  };
}

/** Tickets: in progress (counts against CAP) and the pull queue. Pure. */
export function classifyTickets(issues, prRows, me, blockedBy = {}, phase = DEFAULT_PHASE) {
  const myLabel = `agent:${me}`;
  const prFor = new Map();
  for (const r of prRows) for (const c of r.closes) if (!prFor.has(c.number)) prFor.set(c.number, r);
  const inProgress = [];
  const queue = [];
  for (const i of issues) {
    const labels = i.labels.map((l) => l.name);
    if (!labels.includes(myLabel)) continue;
    const parked = labels.includes("blocked") || labels.includes("needs-info");
    const taken = i.assignees.some((a) => a.login === OWNER_LOGIN) && i.comments.some((c) => /^Taking this/.test(c.body ?? ""));
    const pr = prFor.get(i.number);
    if (taken && !parked) {
      // a finished PR waiting on review, go or merge no longer occupies a slot
      const occupies = !pr || pr.owner === me || pr.draft;
      inProgress.push({ number: i.number, title: i.title, pr: pr?.number ?? null, prState: pr?.state ?? null, occupies });
    } else if (labels.includes("ready-for-agent") && !parked && i.assignees.length === 0 && (!phase || labels.includes(phase))) {
      const wave = labels.find((l) => l.startsWith("wave:")) ?? "wave:9";
      queue.push({ number: i.number, title: i.title, wave, ...(labels.includes("priority:now") ? { now: true } : {}), blockedBy: blockedBy[i.number] ?? null });
    }
  }
  queue.sort((a, b) => Number(!!b.now) - Number(!!a.now) || (a.wave === b.wave ? a.number - b.number : a.wave < b.wave ? -1 : 1));
  const slotsUsed = inProgress.filter((t) => t.occupies).length;
  return { inProgress, queue: queue.filter((q) => q.blockedBy === null || q.blockedBy === 0), slotsUsed, cap: CAP };
}

/**
 * One owner item per PR the owner holds: what is stuck, what to do (the click or command spelled
 * out), and the recommended answer when it is a choice. Plain sentences, no label names: this is
 * the only text the loop writes for the owner. Pure.
 */
export function ownerItem(r) {
  const url = PR_URL(r.number);
  if (r.state === "needs go") {
    const what = r.goFor.length ? `changes ${r.goFor.join(" and ")}` : "introduces something the merge pass named in its comment";
    return {
      number: r.number,
      stuck: `PR #${r.number} (${r.title}) ${what} and waits for your go.`,
      action: `Read "Risks / blast radius" on ${url}, then comment the single word go on the PR.`,
      recommend: r.approved ? `Say go: ${r.reviewer} reviewed it and found nothing blocking.` : "Say go unless the risk section names something you did not expect.",
    };
  }
  if (r.state === "needs info") {
    const q = r.lastComment ? ` Its last comment asks: "${r.lastComment}"` : "";
    return {
      number: r.number,
      stuck: `PR #${r.number} (${r.title}) has a question only you can answer.${q}`,
      action: `Answer in a comment on ${url}, then run: gh pr edit ${r.number} --remove-label needs-info`,
      recommend: null,
    };
  }
  if (r.state === "superseded") {
    return {
      number: r.number,
      stuck: `PR #${r.number} (${r.title}) is finished with (its last comment says by what) and only you can close it.`,
      action: `Run: gh pr close ${r.number}`,
      recommend: "Close it. To stop seeing these, allow the agents to close PRs (docs/agents, \"let the agents finish their own steps\").",
    };
  }
  return { number: r.number, stuck: `PR #${r.number} (${r.title}) is with you: ${r.why}.`, action: `Open ${url}.`, recommend: null };
}

function questionItem(i) {
  return {
    number: i.number,
    stuck: `Issue #${i.number} (${i.title}) has a question only you can answer.`,
    action: `Answer in a comment on https://github.com/${REPO.owner}/${REPO.name}/issues/${i.number}, then run: gh issue edit ${i.number} --remove-label needs-info`,
    recommend: null,
  };
}

// ---- deploy ----------------------------------------------------------------------------------
//
// A deploy is an operation Codex runs from main (AGENTS.md rule 6) and records as a release tagged
// deploy-v<n>. The owner decides when. This answers "should I, and what do I get": the PRs merged
// since that tag, split into what users will see (anything under src/, public/ or drizzle/) and
// internal work (docs, scripts, skills, CI, package.json alone), plus the two things that make a
// deploy more than a click: a migration and a configuration change.

const USER_VISIBLE = /^(src\/|public\/|drizzle\/)/;
// The configuration files of merge-pass §2, external-integration check 2; board.test.mjs fails when they differ.
export const CONFIG_FILES = /^(src\/lib\/config\.ts|deploy\.env\.example|liara\.json|\.env\.staging\.example)$/;

/**
 * @param {object} p
 * @param {{tag:string, date:string}|null} p.last  the latest deploy-v release, or null when none exists
 * @param {{number:number, title:string, files:string[]}[]} p.merged  PRs merged to main after that tag, oldest first
 * @param {"green"|"red"|"pending"|"unknown"} p.mainCi  the last CI run on main
 * @param {number} [p.now]
 */
export function deployStatus({ last, merged, mainCi, now = Date.now() }) {
  const visible = merged.filter((m) => m.files.some((f) => USER_VISIBLE.test(f) && !/\.test\.tsx?$/.test(f)));
  const internal = merged.filter((m) => !visible.includes(m));
  const migration = merged.some((m) => riskyAreas(m.files).includes("migrations"));
  const variables = merged.filter((m) => m.files.some((f) => CONFIG_FILES.test(f)));
  const days = last ? daysSince(last.date, now) : null;
  let verdict;
  if (!merged.length) verdict = "nothing to deploy";
  else if (!visible.length) verdict = "nothing for users yet";
  else if (mainCi === "red") verdict = "wait";
  else if (mainCi === "pending") verdict = "soon";
  else verdict = "deploy now";
  return { last, days, merged, visible, internal, migration, variables, mainCi, verdict };
}

export function renderDeploy(d) {
  if (d.blockedReason) return `Deploy: nothing to deploy (${d.blockedReason}).`;
  const since = d.last ? `since ${d.last.tag}${d.days !== null ? ` (${d.days === 0 ? "today" : `${d.days} day${d.days > 1 ? "s" : ""} ago`})` : ""}` : "since the first commit (no deploy recorded)";
  const lines = [];
  if (d.verdict === "nothing to deploy") {
    lines.push(`Deploy: nothing to deploy. Production already has everything on main ${since}.`);
    return lines.join("\n");
  }
  if (d.verdict === "nothing for users yet") {
    lines.push(`Deploy: not worth it yet. ${d.merged.length} PR${d.merged.length > 1 ? "s" : ""} merged ${since}, all internal (docs, scripts, CI); nothing would change for users.`);
    lines.push(`  ${d.internal.map((m) => `#${m.number}`).join(", ")}`);
    return lines.join("\n");
  }
  const head = d.verdict === "deploy now" ? "Deploy now:" : d.verdict === "wait" ? "Deploy: wait, CI on main is red." : "Deploy: soon, CI on main is still running.";
  lines.push(`${head} ${d.visible.length} user-visible change${d.visible.length > 1 ? "s" : ""} ${since}:`);
  for (const m of d.visible) lines.push(`  #${m.number} ${m.title}`);
  if (d.internal.length) lines.push(`  plus ${d.internal.length} internal (${d.internal.map((m) => `#${m.number}`).join(", ")}): nothing changes for users.`);
  const care = [];
  if (d.migration) care.push("a database migration is included: Codex backs the database up first (liara-deploy §3)");
  if (d.variables.length) care.push(`${d.variables.map((m) => `#${m.number}`).join(", ")} touched configuration: read its "Risks / blast radius" for a variable to set in Liara`);
  lines.push(care.length ? `  Before you say yes: ${care.join("; ")}.` : "  No migration and no new variable: a plain redeploy.");
  if (d.verdict === "deploy now") lines.push('  Do: tell Codex "deploy main". It follows .agents/skills/liara-deploy and records the release as deploy-v<n>.');
  return lines.join("\n");
}

export function buildBoard({ me, prs, details, issues, blockedBy, paused = false, pausedBy = null, humanIssues = [], questionIssues = [], phase = DEFAULT_PHASE, now = Date.now(), refreshed = [], deploy = null, control = { mode: "none (control plane absent)", routing: {} } }) {
  const rows = prs.map((pr) => classifyPr(pr, details[`pr_${pr.number}`], me, now)).sort((a, b) => a.number - b.number);
  for (const row of rows) {
    const reason = controlReason(control, "merge", row.risky);
    if (row.next === "merge-pass" && reason) {
      row.next = control.invalid ? "nothing" : "wait";
      row.why = reason;
    }
  }
  const tickets = classifyTickets(issues, rows, me, blockedBy, phase);
  const other = me === "claude" ? "codex" : "claude";
  const toFix = rows.find((r) => r.owner === me && r.next === "fix-pr");
  const toReview = rows.find((r) => r.owner === me && r.next === "review-pr");
  const staleOwner = rows.filter((r) => r.by === me && r.owner === "owner" && r.idleDays >= STALE_OWNER_DAYS);
  const step =
    paused ? { step: "paused", pr: null, why: "an open issue carries the paused label" }
    : toFix ? { step: "fix-pr", pr: toFix.number, why: toFix.why }
    : toReview ? { step: "review-pr", pr: toReview.number, why: toReview.why }
    : rows.some((r) => r.next === "merge-pass") ? { step: "merge-pass", pr: null, why: `${rows.filter((r) => r.next === "merge-pass").map((r) => `#${r.number}`).join(", ")} can merge` }
    : staleOwner.length
      ? { step: "nothing", pr: null, why: `queue closed: my PR ${staleOwner.map((r) => `#${r.number}`).join(", ")} has waited on the owner for ${Math.max(...staleOwner.map((r) => r.idleDays))} days` }
    : tickets.slotsUsed >= CAP ? { step: "nothing", pr: null, why: `both slots in use (${tickets.inProgress.filter((t) => t.occupies).map((t) => `#${t.number}`).join(", ")})` }
    : tickets.queue.length ? { step: "pull-ticket", pr: tickets.queue[0].number, why: `${tickets.queue[0].now ? "priority:now, " : ""}${tickets.queue[0].wave}, lowest number in my queue` }
    : { step: "nothing", pr: null, why: "my queue is empty" };
  const blockedMerge = rows.find((r) => r.owner === "merge" && r.next !== "merge-pass");
  if (!["paused", "fix-pr", "review-pr", "merge-pass"].includes(step.step) && blockedMerge) {
    Object.assign(step, { step: control.invalid ? "nothing" : "wait", pr: null, why: blockedMerge.why });
  }
  if (step.step === "pull-ticket") {
    const reason = controlReason(control, "pull");
    if (reason) Object.assign(step, { step: "nothing", pr: null, why: reason });
  }
  const ownerItems = [...rows.filter((r) => r.owner === "owner").map(ownerItem), ...questionIssues.map(questionItem)];
  if (paused) {
    const n = pausedBy ? `issue #${pausedBy}` : "an open issue";
    ownerItems.unshift({
      number: pausedBy,
      stuck: `Both agents are stopped: ${n} carries the paused label.`,
      action: pausedBy ? `To resume, run: gh issue edit ${pausedBy} --remove-label paused` : "To resume, remove the paused label from that issue.",
      recommend: null,
    });
  }
  const waitingOnOwner = ownerItems.map((i) => `${i.stuck} ${i.action}`);
  return { me, other, paused, prs: rows, tickets, step, staleOwner, ownerItems, waitingOnOwner, humanIssues, refreshed, deploy: deploy ? controlDeploy(deploy, control) : null, mode: control.mode, routing: control.routing };
}

const VERB = { "fix-pr": "fix", "review-pr": "review", "merge-pass": "merge", implementer: "draft", wait: "CI", "pull-ticket": "start" };

function prLine(r, { verb = true } = {}) {
  const title = r.title.length > 58 ? `${r.title.slice(0, 57)}\u2026` : r.title;
  const facts = [];
  if (r.ci.summary !== "green") facts.push(`CI ${r.ci.summary}`);
  if (r.mergeState === "BEHIND") facts.push("behind main");
  if (r.rounds) facts.push(`${r.rounds} review round${r.rounds > 1 ? "s" : ""}`);
  if (r.risky.length) facts.push(`risky: ${r.risky.join(", ")}`);
  if (r.approved) facts.push(`approved by ${r.reviewer}`);
  if (r.idleDays >= 1) facts.push(`idle ${r.idleDays}d`);
  const head = `  #${String(r.number).padEnd(4)} ${title}`;
  const action = r.owner === "merge" && r.next === "wait" ? "wait" : VERB[r.next];
  const what = verb && action ? `${action}: ${r.why}` : r.why;
  return `${head}\n        ${what}${facts.length ? `  (${facts.join("; ")})` : ""}`;
}

/** The agent's board as sentences grouped by who acts. `next:` stays the decision line the skills read. */
export function renderText(board) {
  const lines = [];
  for (const l of board.refreshed) lines.push(l);
  if (board.refreshed.length) lines.push("");
  lines.push(`Board for ${board.me}${board.paused ? "  (PAUSED: an open issue carries the paused label)" : ""}`);
  lines.push(`Mode: ${board.mode}`);
  const groups = [
    [`Yours (${board.me})`, (r) => r.owner === board.me],
    [`Theirs (${board.other})`, (r) => r.owner === board.other],
    ["Waiting on the owner", (r) => r.owner === "owner"],
    ["Ready to merge", (r) => r.owner === "merge" && r.next === "merge-pass"],
    ["Merge held by mode", (r) => r.owner === "merge" && r.next !== "merge-pass"],
    ["CI running", (r) => r.owner === "ci"],
  ];
  const seen = new Set();
  for (const [name, pick] of groups) {
    const rows = board.prs.filter(pick);
    if (!rows.length) continue;
    lines.push("");
    lines.push(`${name}:`);
    for (const r of rows) {
      seen.add(r.number);
      lines.push(prLine(r, { verb: name !== "Waiting on the owner" }));
    }
  }
  const rest = board.prs.filter((r) => !seen.has(r.number));
  if (rest.length) {
    lines.push("");
    lines.push("Other:");
    for (const r of rest) lines.push(prLine(r));
  }
  if (!board.prs.length) {
    lines.push("");
    lines.push("No open PRs.");
  }
  lines.push("");
  const ip = board.tickets.inProgress.map((t) => `#${t.number}${t.pr ? ` (PR #${t.pr}, ${t.prState}${t.occupies ? "" : ", slot free"})` : ""}`);
  lines.push(`Tickets: ${board.tickets.slotsUsed} of ${board.tickets.cap} slots used${ip.length ? `: ${ip.join(", ")}` : ""}.`);
  lines.push(`Queue: ${board.tickets.queue.slice(0, 5).map((q) => `#${q.number} (${q.now ? "now, " : ""}${q.wave})`).join(", ") || "empty"}.`);
  if (board.deploy) lines.push(`Undeployed: ${board.deploy.visible.length} user-visible, ${board.deploy.internal.length} internal PR(s)${board.deploy.last ? ` since ${board.deploy.last.tag}` : ""} (details: --owner).`);
  lines.push("");
  lines.push(`next: ${board.step.step}${board.step.pr ? ` #${board.step.pr}` : ""}  (${board.step.why})`);
  if (board.waitingOnOwner.length <= 1) lines.push(`waiting on owner: ${board.waitingOnOwner[0] ?? "nothing"}`);
  else {
    lines.push("waiting on owner:");
    for (const w of board.waitingOnOwner) lines.push(`  - ${w}`);
  }
  return lines.join("\n");
}

/** The owner's view: only their items, as sentences. Nothing here names a label or a checklist line. */
export function renderOwner(board) {
  const lines = [];
  if (board.ownerItems.length === 0) lines.push("Nothing waits on you. The agents can keep going: type /next in either one.");
  else {
    lines.push(`${board.ownerItems.length} thing${board.ownerItems.length > 1 ? "s" : ""} wait${board.ownerItems.length > 1 ? "" : "s"} on you:`);
    board.ownerItems.forEach((i, k) => {
      lines.push("");
      lines.push(`${k + 1}. ${i.stuck}`);
      lines.push(`   Do: ${i.action}`);
      if (i.recommend) lines.push(`   Recommended: ${i.recommend}`);
    });
  }
  if (board.deploy) {
    lines.push("");
    lines.push(renderDeploy(board.deploy));
  }
  if (board.humanIssues.length) {
    lines.push("");
    lines.push(`Issues only you can do (${board.humanIssues.length}), oldest first; each says what to do in its body:`);
    for (const i of board.humanIssues) lines.push(`  #${i.number} ${i.title}`);
  }
  return lines.join("\n");
}

export function renderPr(board, number) {
  const r = board.prs.find((p) => p.number === number);
  if (!r) return `#${number} is not an open PR`;
  const lines = [`#${r.number} ${r.title}`, `by ${r.by}, head ${r.head}, ${r.state}: ${r.why}`, `owner ${r.owner}, next ${r.next}`];
  lines.push(`labels: ${r.labels.join(" ")}`);
  lines.push(`ci: checks ${r.ci.checks}, e2e ${r.ci.e2e}; ${r.mergeable} ${r.mergeState}; rounds ${r.rounds}; go ${r.go}; closes ${r.closes.map((c) => `#${c.number} ${c.state}`).join(", ") || "nothing"}; risky ${r.risky.join(", ") || "no"}`);
  if (r.threads.length) {
    lines.push("unresolved threads (reply with databaseId, resolve with id):");
    for (const t of r.threads) lines.push(`  ${t.answered ? "answered" : t.blocking ? "BLOCKING" : "open    "} db ${t.databaseId} ${t.path ?? ""}: ${t.body}  [${t.id}]`);
  }
  return lines.join("\n");
}

// ---- gh access ----------------------------------------------------------------------------

function gh(args, input) {
  return execFileSync("gh", args, { encoding: "utf8", input, maxBuffer: 64 * 1024 * 1024, windowsHide: true });
}

function fetchControl() {
  try {
    const query = `query{repository(owner:"${REPO.owner}",name:"${REPO.name}"){pinnedIssues(first:10){nodes{issue{title labels(first:100){nodes{name}}}}}}}`;
    const candidates = JSON.parse(gh(["api", "graphql", "-f", `query=${query}`])).data.repository.pinnedIssues.nodes.map((pin) => pin.issue);
    const roadmaps = candidates.filter((i) => /^Roadmap and working agreement(?: \(read first\))?$/.test(i.title));
    if (roadmaps.length !== 1) return invalidControl("expected one Roadmap and working agreement issue");
    return readControlPlane(roadmaps[0].labels.nodes.map((l) => l.name));
  } catch (error) {
    return invalidControl(`roadmap unreadable: ${error.message.split("\n")[0]}`);
  }
}

export function fetchAll(me, phase = DEFAULT_PHASE) {
  const prs = JSON.parse(
    gh(["pr", "list", "--state", "open", "--limit", "100", "--json", "number,title,isDraft,author,headRefName,headRefOid,labels,mergeable,mergeStateStatus,statusCheckRollup,files,updatedAt"]),
  );
  let details = {};
  if (prs.length) {
    const parts = prs.map(
      (p) =>
        `pr_${p.number}: pullRequest(number:${p.number}){closingIssuesReferences(first:5){nodes{number state}} reviewThreads(first:100){nodes{id isResolved comments(first:1){nodes{databaseId path body author{login}}} last:comments(last:1){nodes{body author{login}}}}} reviews(first:100){nodes{body author{login}}} comments(first:100){nodes{body author{login}}}}`,
    );
    const query = `query($o:String!,$r:String!){repository(owner:$o,name:$r){${parts.join(" ")}}}`;
    details = JSON.parse(gh(["api", "graphql", "-f", `query=${query}`, "-F", `o=${REPO.owner}`, "-F", `r=${REPO.name}`])).data.repository;
  }
  // all my open issues: a claimed ticket outside the phase still holds a slot; the phase filters the queue only
  const issues = JSON.parse(gh(["issue", "list", "--state", "open", "--limit", "100", "--label", `agent:${me}`, "--json", "number,title,labels,assignees,comments"]));
  const pausedIssues = JSON.parse(gh(["issue", "list", "--state", "open", "--label", "paused", "--limit", "1", "--json", "number"]));
  const paused = pausedIssues.length > 0;
  const pausedBy = pausedIssues[0]?.number ?? null;
  const humanIssues = JSON.parse(gh(["issue", "list", "--state", "open", "--label", "ready-for-human", "--limit", "100", "--json", "number,title"])).sort((a, b) => a.number - b.number);
  const questionIssues = JSON.parse(gh(["issue", "list", "--state", "open", "--label", "needs-info", "--assignee", OWNER_LOGIN, "--limit", "100", "--json", "number,title"])).sort((a, b) => a.number - b.number);
  const draft = buildBoard({ me, prs, details, issues, blockedBy: {}, paused, phase });
  const blockedBy = {};
  for (const q of draft.tickets.queue.slice(0, 3)) {
    try {
      blockedBy[q.number] = Number(gh(["api", `repos/${REPO.owner}/${REPO.name}/issues/${q.number}`, "--jq", ".issue_dependencies_summary.blocked_by // 0"]).trim());
    } catch {
      blockedBy[q.number] = 0;
    }
  }
  return { me, prs, details, issues, blockedBy, paused, pausedBy, humanIssues, questionIssues, phase };
}

// ---- refresh ---------------------------------------------------------------------------------
//
// Both agents start a tick by fetching in the same root checkout, sometimes in the same second, which
// is where "cannot lock ref" and "FETCH_HEAD: Permission denied" came from. One place does it now,
// with a retry, and never pulls into a dirty tree or a branch other than main.

const sleep = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);

function retry(fn, what, tries = 3) {
  for (let i = 1; ; i++) {
    try {
      return fn();
    } catch (e) {
      if (i >= tries) throw new Error(`${what} failed after ${tries} tries: ${String(e.stderr ?? e.message).trim().split("\n")[0]}`);
      sleep(1500 * i);
    }
  }
}

/** Fetch with a retry, prune, GC merged worktrees, fast-forward the root main. Returns lines to print. */
export function refresh() {
  const lines = [];
  retry(() => git(["fetch", "-q", "--prune", "origin"]), "git fetch");
  git(["worktree", "prune"]);
  const onMain = git(["branch", "--show-current"]) === "main";
  const clean = git(["status", "--porcelain", "--untracked-files=no"]) === "";
  if (onMain && clean) {
    const before = git(["rev-parse", "--short", "HEAD"]);
    retry(() => git(["merge", "-q", "--ff-only", "origin/main"]), "fast-forward main");
    const after = git(["rev-parse", "--short", "HEAD"]);
    lines.push(before === after ? `main at ${after}, already current` : `main ${before} -> ${after}`);
  } else {
    lines.push(`root checkout not fast-forwarded: ${onMain ? "uncommitted changes" : "not on main"}`);
  }
  try {
    lines.push(...gc().split("\n").filter((l) => !l.startsWith("  ")));
  } catch (e) {
    lines.push(`worktree-gc skipped: ${String(e.message).split("\n")[0]}`);
  }
  return lines;
}

/** What a deploy would ship: latest deploy-v release, merged PRs after it, CI on main. */
export function fetchDeploy() {
  const releases = JSON.parse(gh(["release", "list", "--limit", "20", "--json", "tagName,publishedAt"])).filter((r) => /^deploy-v\d+$/.test(r.tagName));
  const last = releases[0] ? { tag: releases[0].tagName, date: releases[0].publishedAt } : null;
  let numbers = [];
  try {
    if (last) git(["fetch", "-q", "origin", `refs/tags/${last.tag}:refs/tags/${last.tag}`]);
    const range = last ? `${last.tag}..origin/main` : "origin/main";
    const log = git(["log", "--first-parent", "--merges", "--format=%s", range]);
    numbers = [...log.matchAll(/^Merge pull request #(\d+)/gm)].map((m) => Number(m[1])).reverse();
  } catch {
    numbers = [];
  }
  let merged = [];
  if (numbers.length) {
    const prs = JSON.parse(gh(["pr", "list", "--state", "merged", "--limit", "100", "--json", "number,title,files"]));
    const byNumber = new Map(prs.map((p) => [p.number, p]));
    merged = numbers.map((n) => {
      const p = byNumber.get(n);
      return { number: n, title: p?.title ?? `PR #${n}`, files: (p?.files ?? []).map((f) => f.path) };
    });
  }
  let mainCi = "unknown";
  try {
    const run = JSON.parse(gh(["run", "list", "--branch", "main", "--event", "push", "--workflow", "CI", "--limit", "1", "--json", "conclusion,status"]))[0];
    mainCi = !run ? "unknown" : run.status !== "completed" ? "pending" : run.conclusion === "success" ? "green" : "red";
  } catch {
    mainCi = "unknown";
  }
  return deployStatus({ last, merged, mainCi });
}

function main(argv) {
  const arg = (name) => {
    const i = argv.indexOf(name);
    return i === -1 ? null : argv[i + 1];
  };
  const owner = argv.includes("--owner") || argv.includes("--deploy");
  const me = arg("--me") ?? (owner ? "claude" : null); // the owner's items do not depend on who asks
  if (me !== "claude" && me !== "codex") {
    console.error("usage: node scripts/board.mjs --me claude|codex [--json] [--pr <n>] [--phase <label>|--all-phases]\n       node scripts/board.mjs --owner [--json] | --deploy\n       add --refresh to fetch, prune and GC worktrees, and fast-forward main first");
    process.exit(2);
  }
  const phase = argv.includes("--all-phases") ? "" : arg("--phase") ?? DEFAULT_PHASE;
  const pr = arg("--pr");
  if (argv.includes("--pr") && !/^\d+$/.test(pr ?? "")) {
    console.error("--pr needs a PR number");
    process.exit(2);
  }
  if (argv.includes("--deploy")) {
    const control = fetchControl();
    const deploy = controlDeploy(fetchDeploy(), control);
    console.log(argv.includes("--json") ? JSON.stringify({ mode: control.mode, routing: control.routing, deploy }, null, 2) : `Mode: ${control.mode}\n${renderDeploy(deploy)}`);
    return;
  }
  const refreshed = argv.includes("--refresh") ? refresh() : [];
  const board = buildBoard({ ...fetchAll(me, phase), refreshed, control: fetchControl(), deploy: owner || argv.includes("--refresh") ? fetchDeploy() : null });
  if (pr) console.log(`Mode: ${board.mode}\n${renderPr(board, Number(pr))}`);
  else if (owner && argv.includes("--json")) console.log(JSON.stringify({ ownerItems: board.ownerItems, humanIssues: board.humanIssues, paused: board.paused, deploy: board.deploy, mode: board.mode, routing: board.routing }, null, 2));
  else if (owner) console.log(`Mode: ${board.mode}\n${renderOwner(board)}`);
  else if (argv.includes("--json")) console.log(JSON.stringify(board, null, 2));
  else console.log(renderText(board));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main(process.argv.slice(2));
