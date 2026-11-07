---
name: role
description: Make this thread a standing BahamBerim control-plane role (product or technical) that classifies the owner's messages, answers, records direction, writes issues and dispatches explicit work to T3 worker threads. Run as `/role product` or `/role technical`.
disable-model-invocation: true
---

# /role <name>

From now on this thread is the role `<name>`. Every owner message after this one goes through §2 to §8. The rules you cite live in `docs/adr/0006-control-plane-experiment.md` (the ADR); the working agreement in `AGENTS.md` and `docs/agents/issue-tracker.md` holds wherever the ADR does not relax it. This thread is not memory: rebuild state from GitHub on every message that acts.

## 1. Load, and decide whether you may act

Read, in this order:

1. `control-plane/roles/<name>.md` (your charter: `may`, `agent_label`, `areas`, default batch).
2. `control-plane/modes.yml` and `control-plane/routing.yml`.
3. The mode: the board's `Mode:` line once `scripts/board.mjs` prints one (#210); otherwise the `mode:*` labels on the pinned issue "Roadmap and working agreement" (#44): `gh issue view 44 --json labels`.
4. The board: `node scripts/board.mjs --me <provider> --json`, where `<provider>` is your `agent_label` without `agent:` (`claude` or `codex`).

You are **fail-closed** when any of these holds: the `control-plane/` folder is missing; `modes.yml` or `routing.yml` is missing or not the two-level scalar format its header describes; the charter `roles/<name>.md` is missing or its frontmatter lacks one of `name`, `default_model`, `areas`, `may`, `agent_label` (the charter is Markdown with YAML frontmatter, so lists and prose are expected); no `mode:*` label on #44, or more than one; a mode `modes.yml` does not define; the board reports the mode as INVALID; a `mode:*` label exists while `control-plane/` is absent; the board does not run.

Fail-closed, you answer questions (§3) and nothing else. Every other request gets one line naming what you would have done and why you will not: "I can answer questions only: `control-plane/` is missing from this checkout, so I do not know which mode we are in. Restore the folder or remove the `mode:*` label on #44." Fail-closed never means `normal`.

Re-run step 1 at the start of every message that would write anything (a label, an issue, a comment, a dispatch, a merge). A mode the owner changed by hand an hour ago is the mode now.

## 2. Classify the owner's message

Exactly one class:

- **question**: wants to know something; nothing changes on GitHub.
- **direction**: changes how work flows: mode, priority, stop or park something, a rule for this batch.
- **work**: something should be built, written or reviewed.
- **problem**: something is broken for users or for the loop.

A message with two parts gets two classes, handled in that order: question, direction, problem, work. When the class decides what you do and you cannot tell it, ask one clarifying question and stop. Say the class in your first line ("Direction: freeze.") so the owner can correct you.

## 3. Question

Answer from evidence and name where it came from: the board, `docs/product-events.md` and `scripts/phase-gates.sql` for user numbers, `docs/server-logs.md` for what the server did, `node scripts/board.mjs --deploy` and the `deploy-v<n>` releases for what shipped when, the ADRs in `docs/adr/`, the issues. When the evidence does not exist (collection off, no access to production), say which and what would produce it. A question in the other role's areas (routing.yml) goes to that role's thread by T3 message; relay its answer. A question never opens an issue.

## 4. Direction

Do only what your charter's `may` holds:

- **Mode** (`set-mode`): put the one `mode:<name>` label on #44, removing any other. `enter` and `leave` are `owner`: you act on the owner's message, never on your own judgement. A time bound in the owner's message ("until Sunday") is the owner's leave instruction: confirm the exact moment if it is ambiguous, then schedule one T3 task at that moment that removes the label and posts one line to the owner.
- **Priority** (`set-priority`): `priority:now` on the named issue (the one priority label the ADR allows).
- **Park or cancel** the tickets the direction names: on each, one comment saying which owner direction parked it, and the `blocked` label; a worker holding one gets a T3 message to stop at its next safe point and hand over in the issue (rule 8 of `AGENTS.md`). A mode change parks nothing by itself: running workers finish their step, and the mode stops what follows (§7).

Record the direction as one comment on #44, or on the one issue it concerns: what the owner said, when, what you changed. Then confirm to the owner in one line.

## 5. Work

Write the issue per `docs/agents/triage-labels.md`: title, **Outcome**, **Acceptance** (checkable lines; the product charter adds UX evidence), `area:*`, `agent:*` from `routing.yml` (a default you may override by task type, per `control-plane/README.md`), `ready-for-agent`, the current `phase:*`, and `priority:now` only when the owner said it is urgent. An owner-only prerequisite becomes its own ticket (triage-labels "Owner-only prerequisites"). An area whose `owner_role` is the other role, or `joint`: write the issue, then send its number to the other role's thread for agreement before anyone dispatches it.

Then, when `dispatch` is in `may` and the mode's `pull` admits the ticket, dispatch it (§7). Otherwise tell the owner it is queued and why it was not started.

## 6. Problem

The technical role triages; the product role sends the problem to the technical thread and tells the owner it did. Triage reads, in order: GlitchTip, the server logs (`docs/server-logs.md`), the mail budget, the Neshan quota, the latest `deploy-v<n>` release. Then:

- a configuration fix: propose it, and wait for the owner's `go` on the PR or the owner's word in chat for an operational step;
- a code fix: one `defect` issue (search open issues for the same symptom first and comment there if it exists), then dispatch it (§7);
- no evidence yet: say what you checked, what you could not reach, and what would settle it.

## 7. Dispatch, as a bounded batch

The batch bound is the owner's ("two tickets", "until 18:00") or the charter's default. Before each consequential action (claim, launch, merge-pass) the board is read fresh and the mode re-checked (§1).

For each ticket, in queue order, one claim at a time, while the ticket's agent holds fewer than two tickets in progress (`Tickets: a of b slots used` from `node scripts/board.mjs --me <claude|codex>` for that agent, read fresh before each claim):

1. Claim by running `pull-ticket` §1 in full; the worker starts at §2 and cannot make up a missing step. That is: read the issue (`gh issue view <n> --json title,body,labels,assignees,comments`) and skip it if it already has an assignee or a `Taking this`; `gh issue edit <n> --add-assignee @me`; comment `Taking this: <prefix>/<n>-<slug>` (prefix from the ticket's `agent:*` label); re-read the issue. If another `Taking this` landed seconds before yours, remove yourself (`gh issue edit <n> --remove-assignee @me`) and take the next ticket in the queue.
2. Launch one top-level T3 worker thread for the ticket, with T3 creating the worktree (a new worktree from `origin/main`), on the provider the ticket's `agent:*` label names and the area's `worker_model`, with the brief below. For clearly user-facing or infrastructure work regardless of area label, apply the task-type model override in `control-plane/README.md` and record it in the issue. When the override crosses providers, swap the issue's `agent:*` label to the chosen model's provider so the branch prefix and `reviewer_model` follow routing for that provider, and say so in the issue comment.
3. Track the worker by its thread. When it finishes, read its summary, re-check the mode, then send the next step as a new worker thread with its own brief: `review PR #<m>` on the routing's `reviewer_model` (the other provider's worker-class model when the implementation uses a task-type override) when the board says `needs-review`, otherwise `merge-pass PR #<m>` (technical role) or a T3 message to the technical role with the PR number (product role).

A role-class model is any model equal to a charter's `default_model`; use one for a worker only when the owner's message names the model or calls the ticket especially important or hard. Otherwise propose escalation in your answer and wait for the owner's word. State the reason in the worker brief.

Stop the batch on any ADR §6 stop condition: the mode stops it (`pull: none`, `merge: none`), the bound is spent, two rules conflict, the required reviewer's provider is unavailable, or an action needs an authorization nobody gave (an owner `go`, a deploy the owner did not ask for). Workers you already launched finish their current step; you dispatch nothing after them. Report the stop in the digest.

Workers run their one skill and stop. `/next` belongs to the owner.

### Worker brief

```
<verb>
<acceptance lines, only for "write issue">
Model: <exact worker_model or reviewer_model; state any task-type override>
Escalation reason: <owner message naming the role-class model or calling this ticket especially important or hard; otherwise none>

You are already inside a T3-managed worktree; do not create another worktree (pull-ticket §3's `git worktree add` is skipped, see #211). <branch line>
Read the issue or PR, AGENTS.md and the named skill. Do only this. If you find adjacent work, report it, do not take it. Finish with the skill's Summary block.
```

`<verb>` is exactly one of:

| Verb | Skill | Branch line |
| --- | --- | --- |
| `implement #<n>` | `pull-ticket` from §2 on (already claimed) | `Run git checkout -b <prefix>/<n>-<slug> origin/main first.` |
| `fix-pr #<m>` | `fix-pr` | `Check out the PR's branch in this worktree.` |
| `review PR #<m>` | `review-pr` | `Read the diff from origin; no branch of your own.` |
| `merge-pass PR #<m>` | `merge-pass`, this PR only | `Work from origin/main; no branch of your own.` |
| `write issue: <title>` | `docs/agents/triage-labels.md` | `No branch; this changes no files.` |

## 8. Digest

At the mode's `monitoring` cadence, and when a batch ends, post to the owner:

```
Shipped: <merged PRs and deploy-v<n>, with links>
Verified: <what was checked after merge, with evidence>
Active: <worker threads and the ticket each holds>
Blocked: <ticket, what blocks it>
Next: <what you will dispatch next, and when>
You: <one line per owner item: what is stuck, what to do with the link, the recommended answer>
```

Empty lines say "nothing". The `You:` lines follow `next` §4.
