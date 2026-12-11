---
status: superseded by ADR 0008 (development and review)
---

# Trial a control plane: two role threads dispatching explicit work

For three weeks the owner hands direction to two standing **role** threads in T3 Code, a product role on Claude and a technical role on Codex, which dispatch explicit instructions to **worker** threads. Every hard rule of the working agreement keeps its meaning; the rules this trial relaxes are listed in §4 and nowhere else; the whole layer is removed by the procedure in §10. Terms in bold are defined in [GLOSSARY.md](../../GLOSSARY.md). The companion tickets are not authoritative until this ADR merges: #209 (charters, `modes.yml`, `routing.yml`, the `/role` skill), #210 (board support for mode, routing and `priority:now`, failing closed), #211 (skills working inside a T3-owned worktree, worktree GC).

## 1. Context

The loop works, but it is driven by the owner's attention. The owner's problems, in their words reduced to one line each:

1. Attention is the scarce resource; each `/next` tick costs a context switch.
2. Routing is manual: infrastructure goes to Codex, UI to Claude, and the owner decides which every time.
3. Urgent work forces the owner to hand-make the issue, the PR and the review request, so `/next` cannot be relied on when it matters.
4. Fast answers ("what is blocked?", "did X ship?") come from chat, not from issues, and chat is not a record.
5. The owner wants to trust the result without reading code.
6. Visibility: the owner cannot see what is running without opening sessions.
7. The owner wants to delegate judgment, with memory that survives a session.
8. Constraints: laptop only, GitHub is the source of truth, and the loop is label-oriented.

Rejected:

- **Paperclip** (open-source agent company runtime): scored about 50% against the owner's 70% usefulness bar. It keeps its own task tracker, so GitHub would stop being the single source of truth; its agent heartbeats spend tokens while idle; its embedded Postgres has known bugs on Windows; and its GitHub plugins sync status and comments only, not the label-driven state table this repo runs on.
- **Rovai AI** (persistent AI teammates with roles and shared memory, MIT): the closest fit in concept, rejected as too small to depend on (a few hundred stars, documentation mainly in Chinese).
- **OpenClaw**: rejected on security grounds (hundreds of published CVEs, remote-code-execution history, a skills marketplace that has carried malicious skills).
- **A new harness.** Building and maintaining one is a product of its own; the owner's problems are about routing and attention, not about missing harness features.
- **T3 Code is the harness.** It already launches top-level threads with their own worktrees, sends messages between threads, and runs scheduled and webhook tasks, which is everything the roles need.

## 2. Decision

Two role charters and one intake/dispatcher skill, `/role` (#209). The product role runs on Claude (`claude-fable-5-1`); the technical role runs on Codex (`gpt-6-astra`, medium reasoning).

- A role dispatches only **explicit** instructions, each to its own top-level T3 worker thread in a T3-owned worktree: "implement issue N", "review PR M", "merge pass on PR M", "write an issue for X with these acceptance lines". A worker runs the named step skill to its end, records its result in the issue or PR (working agreement rule 8), and ends. A worker never dispatches.
- Workers never run `/next`. `/next` stays the owner's manual tool, unchanged.
- Questions do not go through roles. Plain questions go to any cheap model. State-bearing questions ("what is blocked", "what shipped") go to an intake thread running `/role`, which may run on a mid-size model, answers from a fresh board read, and escalates only decisions to a role.
- A **dispatcher** reads the board once per **batch** and again before each consequential action (§6). GitHub labels, assignees and `Taking this` comments are the memory; the thread never is.
- Which agent takes a ticket is data in `routing.yml` (#209), expressed as the existing `agent:*` label.

## 3. Hard rules, for every role and worker

These are today's rules restated; none is weakened.

- The owner's `go` is required on migrations, auth, the mail budget, production configuration and a new external service, exactly as in [merge-pass §2](../../.agents/skills/merge-pass/SKILL.md#2-classify-the-diff).
- Cross-model review on every risky path per merge-pass §2. The reviewer is the agent that did not author the branch (read from the branch prefix, as merge-pass line 5 does), regardless of which role scoped or dispatched the work.
- Deploy from `main` only, by Codex, per `.agents/skills/liara-deploy/SKILL.md`, on the owner's timing (the one exception is §4, R4).
- `merge-pass` stays the single risk-policy authority; no charter, `modes.yml` or `routing.yml` entry may loosen it.
- A role never manufactures an owner `go`. Because every agent posts under the owner's GitHub account, a role or worker never writes a PR comment whose first word is `go`, and never turns an owner's chat message into one; the owner comments `go` on the PR.
- The **mode** is re-checked before every merge and every deploy, including for work that was dispatched before the mode changed.

## 4. Rules this ADR relaxes (exhaustive)

R1 to R8 hold only for threads running `/role` (roles, intake) or launched by one (workers), only while `control-plane/` exists on `main`, and only while this ADR is not superseded. R9 holds only for the owner, and only for the shutdown PR in §10 step 5. Apart from R9, the owner's own sessions and `/next` follow today's text.

| # | File | Today (quoted) | During the trial |
| --- | --- | --- | --- |
| R1 | `AGENTS.md`, "Agent skills" paragraph | "one ticket is one `/implement` session, no implementer subagents." | Unchanged for every implementer. A thread running `/role` may launch **top-level worker threads**; in-process subagents stay forbidden for everyone. Each worker is still one ticket in one `/implement` session. |
| R2 | `docs/agents/triage-labels.md` | "Priority is the issue number order inside a phase; lower number, higher priority. Do not add priority labels." | Exactly one priority label exists: `priority:now`, set or removed only by the owner or a role. It puts an issue ahead of number order in its agent's queue (#210). No other priority label. |
| R3 | `.agents/skills/next/SKILL.md` §3 and `docs/agents/issue-tracker.md`, "Running the loop" | "One step per tick: when it finishes, stop, even if the board would now name another step." / "One tick refreshes and reads the board (...), does the one step the board names, and stops." | Unchanged for the owner's `/next`. A dispatcher may run a bounded batch of steps (§6); a batch is not a tick. |
| R4 | `docs/agents/issue-tracker.md`, "What needs the owner" | "**Deciding to deploy.** ... To deploy, tell Codex "deploy main"; it follows `.agents/skills/liara-deploy/SKILL.md` and records the release." | Unchanged, unless the owner's message to a role delegates deploy timing for that batch. The deploy is still Codex, from `main`, per the skill, with the mode re-checked first. |
| R5 | `AGENTS.md` rule 1 and `docs/agents/issue-tracker.md`, "Picking your next ticket" | "**Issue first, pulled not pushed.** ... the board picks the ticket" / "The owner does not route tickets. Each agent pulls its own, in this order:" | A dispatcher pulls on behalf of its agent, from the board's queue in the board's order, and pushes the result to a worker as "implement issue N". The owner may route a ticket by telling a role, which records it as `priority:now` (R2) rather than skipping the queue. |
| R6 | `AGENTS.md` rule 2, `docs/agents/issue-tracker.md` "Claiming and handing over", `.agents/skills/pull-ticket/SKILL.md` §3 | "One worktree per issue under `E:/Python Projects/bahamberim-<n>`" / "Always under `E:/Python Projects/bahamberim-<n>`, so `worktree-gc` and the other agent can find it." | A worker works in the worktree T3 creates for its thread, still one per issue, still branched from `origin/main`, still `claude/<n>-<slug>` or `codex/<n>-<slug>`. #211 makes the skills and worktree GC work there; the owner's machine holds 13 worktrees of this repo in three locations today, which is why #211 exists. |
| R7 | `docs/agents/issue-tracker.md`, "Running the loop" and "Merging"; merge-pass front matter | "To work a specific PR, the owner runs the step skill directly" / "The owner says "run the merge pass" to either agent" / "Run when the owner asks for a merge pass" | A dispatcher may start a step skill on a named PR through a worker (`/review-pr`, `/fix-pr`, `/merge-pass` scoped to that PR). The skill's checklist applies word for word; scoping the merge pass to one PR changes which PRs it walks, not what it checks. |
| R8 | `docs/agents/issue-tracker.md`, "PR states" | "nothing else the loop writes to the owner may use another format (`next` §4)" | The **digest** (§7) is a second owner-facing format for its report sections. Every owner item inside a digest keeps the `next` §4 format. |
| R9 | `AGENTS.md` rule 4; `docs/agents/issue-tracker.md`, "Claiming and handing over" and "Merging" | "only `merge-pass` runs `gh pr merge`." / "Merging is done only by the `merge-pass` skill" / "No one types `gh pr merge` by hand." | During shutdown only (§10 step 5), the owner merges exactly one PR by hand while `mode:freeze` is set: the shutdown PR, whose diff deletes `control-plane/` and `.agents/skills/role/`, supersedes this ADR and removes the three pointer sentences, and touches nothing else. Before merging, the owner checks the merge-pass §3 checklist by hand, so merge-pass §2 and §3 remain the source of what must hold, not CI alone. No other PR merges this way, and no agent may use R9. |

R9 is the only exception to `freeze` (§5) and to the hard rule that `merge-pass` is the single risk-policy authority (§3); it exists so the owner can finish §10 without an agent and without lifting the freeze.

Not relaxed, though a reader might expect it: the two-in-progress cap, `Closes`, CI, `verify-bahamberim`, the review loop and its escalation, the `paused` label, `needs-go`, `needs-info`, Phase 0 until the owner says otherwise, and "Chat is not a record."

## 5. Modes

Two modes for the trial, as a `mode:<name>` label on the pinned roadmap issue #44:

- `normal`: today's agreement plus §4.
- `freeze`: no merge, no deploy, no pulling a ticket. Reviews, fixes, issue writing and answering the owner continue. A worker already running finishes its step but does not merge or deploy.

Entry and exit: the owner tells a role, which sets the label, or the owner edits the label. A role never changes the mode on its own judgment.

Precedence and failure: while `control-plane/` exists, a restricted action (merge, deploy, pull) is allowed only when #44 carries exactly one `mode:*` label, that label is `mode:normal`, the board is readable and the control-plane config parses and defines only `normal` and `freeze`. Every other state **stops restricted actions**: no `mode:*` label, more than one, any value other than `normal` or `freeze` (a misspelling such as `mode:nromal`, a deferred mode such as `mode:incident`, anything else), an unreadable board, or a missing or unparsable config. A failure never restores normal permissions; nothing falls back to `normal`. If `control-plane/` is gone but a `mode:*` label of any value remains, the board still fails closed (#210). Only the owner moves the loop out of `freeze` or a failed state: by leaving exactly `mode:normal` on #44, or by shutting the trial down (§10, whose step 5 is the single merge allowed under `freeze`, R9).

Deferred: `campaign` and `incident`, until their entry, exit and precedence are written in a later ADR. Until then a `mode:campaign` or `mode:incident` label is an unknown value and stops restricted actions like any other.

## 6. Dispatcher contract

- **Bounded batches**: N tickets or a time box, as stated in the owner's message or the charter's default, plus a token budget when the owner states one.
- **One dispatcher per role.** Intake threads answer; they never dispatch.
- **Claims are serialized**: the dispatcher claims each ticket per pull-ticket §1 (assignee, `Taking this: <branch>`, re-read) before launching its worker, one ticket at a time.
- **Cap**: two in progress per agent, counted across the owner's sessions and every worker of that agent.
- **Fresh board read** before each consequential action: claim, launch, merge, deploy, mode change.
- **Stop** on `freeze`, an exhausted batch or budget, conflicting policy, an unavailable required reviewer, or missing authorization. A stop that is not one of the owner stops in `next` §3 (`go`, a question, a close, `paused`) becomes an `area:loop` issue per `next` §5 and a line in the digest.
- **Deduplicate**: a repeated alert, webhook or request for the same PR or issue state produces one action.
- **Chat stays available** while workers run; a role answers the owner before it dispatches anything.

## 7. Digest format

Five sections, each line with its issue or PR link: **Shipped**, **Verified**, **Active**, **Blocked**, **Next**. Then the owner items, each in the `next` §4 format with one recommended decision. Nothing else.

## 8. Memory and records

No new decision-log system. Decisions go into ADRs and issues, as today. Role threads are not durable memory: a role rebuilds its state from the board, labels, assignees and issue comments every batch, so a role thread can be closed and restarted without loss. Messages between threads are signals, not records; anything that matters is written to the issue or PR.

## 9. Trial and scorecard

Three weeks from the first supervised ticket, which needs #209, #210 and #211 merged. Compared with the three weeks before it:

| Measure | Source |
| --- | --- |
| Owner interventions per merged PR | owner comments, label changes and chat corrections on PRs merged in the window |
| Owner minutes per week | the owner's own log |
| Chat latency for state-bearing questions | question to answer, in the intake thread |
| Escaped defects | `defect` issues opened against work merged in the window |
| Rework | PRs reopened or reverted |
| UX regressions | `area:design` or `area:copy` defects against work merged in the window |
| Tokens per merged ticket | harness usage per worker and role thread; workers reloading context may dominate, so it is measured, not assumed. The earlier window has no token record, so the baseline is manual `/pull-ticket` sessions run during the trial. |

Stop signal: cost per merged ticket worse than a manual session with no gain in owner time.

## 10. Shutdown procedure

Rollback is not deletion. The owner can run every step without an agent, from the T3 Code UI and a shell in the root checkout.

1. **Freeze first**: `gh issue edit 44 --remove-label mode:normal --add-label mode:freeze`. From here until step 6, nothing merges or deploys except the one shutdown PR the owner merges in step 5 (R9). Any other `mode:*` label still on #44 keeps everything stopped too; step 6 removes it.
2. **Stop the automation**: in T3 Code, delete every scheduled task and webhook task the roles created, and stop every running role, intake and worker thread.
3. **Preserve handoffs**: for each worker worktree with commits not on GitHub, `git -C <worktree> push -u origin HEAD`. Keep the threads' transcripts until step 4 is done.
4. **Reconcile claimed tickets**: list them with `gh issue list --state open --assignee AMohammadzadeh`. A ticket with an open PR keeps it; the normal loop carries it on. A ticket without one gets a handover comment per working agreement rule 8 (what is done, what is left, branch name) and `gh issue edit <n> --remove-assignee AMohammadzadeh`.
5. **Remove the files** through one shutdown PR, merged by the owner under R9 while `mode:freeze` stays on:
   1. `gh issue create --title "Shut down the control-plane trial" --body "Supersedes ADR 0006 per its §10."`; call its number S.
   2. `git worktree add "E:/Python Projects/bahamberim-S" -b shutdown/S-control-plane origin/main`, then in that worktree `git rm -r control-plane .agents/skills/role`. In the same commit, set this ADR's front matter to `status: superseded` with one line saying why, and delete the one-sentence pointers to this ADR from `AGENTS.md`, `docs/agents/issue-tracker.md` and `docs/agents/triage-labels.md` (restoring "Do not add priority labels." to mean what it said). Change nothing else. Commit, `git push -u origin HEAD`, and `gh pr create --base main --title "Shut down the control-plane trial" --body "Closes #S"`; call the PR P.
   3. Check the merge-pass §3 checklist by hand, and merge only when every line holds. `gh pr diff P --name-only` must list only `control-plane/**`, `.agents/skills/role/**`, this ADR and the three files above, so none of merge-pass §2's risky or go paths, and lines 5 and 6 hold. `gh pr view P --json isDraft,mergeable,mergeStateStatus,body` must show `isDraft` false, `MERGEABLE`, `CLEAN`, and a body with `Closes #S` (lines 1, 2, 4). If `mergeStateStatus` is `BEHIND`, run `gh pr update-branch P` and check again. `gh pr checks P` must show `checks` and `e2e` passed on the head (line 3).
   4. `gh pr merge P --merge`. The board keeps failing closed afterwards, because `mode:freeze` is still on #44 without the folder.

   Reverting #210's board flags is not part of the shutdown PR. Without `control-plane/` they do nothing, and while a `mode:*` label remains they fail closed. Revert them, if wanted, as an ordinary ticket after step 6.
6. **Remove the labels last, deliberately**, only after P has merged: `gh issue list --label priority:now --json number --jq '.[].number'` and `gh issue edit <n> --remove-label priority:now` for each, then remove every `mode:*` label from #44 (`gh issue edit 44 --remove-label mode:freeze`, and the same for any other `mode:*` label it carries), then `gh label delete priority:now --yes`, `gh label delete mode:normal --yes`, `gh label delete mode:freeze --yes`. The board is back to today's behaviour.

This procedure does not reverse anything done during the trial: merges, deployments, migrations and spending stay as they are, and are undone, if at all, through the normal loop.

## 11. Visibility

Workers are top-level T3 threads, so the owner watches them live in the thread list. A read-only panel is deferred.

## 12. Extensibility

A goal, not built now. Roles and modes are data (charters, `modes.yml`, `routing.yml`), so a third role or mode should be an edit, not a rewrite. Generic permissions, `reports-to`, arbitrary providers and `--pick --for <role>` are deferred until a third role exists. `scripts/board.mjs` hardcodes `claude` and `codex`, which is what blocks a third role today; generalizing it is a later ticket.
