# Issue tracker: GitHub

Issues and specs for this repo live as GitHub issues. Use the `gh` CLI for all operations.

## Conventions

- **Create an issue**: `gh issue create --title "..." --body "..."`. Use a heredoc for multi-line bodies.
- **Read an issue**: `gh issue view <number> --json number,title,body,labels,comments`.
- **List issues**: `gh issue list --state open --json number,title,body,labels,comments --jq '[.[] | {number, title, body, labels: [.labels[].name], comments: [.comments[].body]}]'` with appropriate `--label` and `--state` filters.
- **Make an issue a sub-issue of a parent**: `gh issue create --parent <parent> ...`, or `gh issue edit <parent> --add-sub-issue <child>` afterwards (`gh` 2.94+). Older `gh`: `gh api --method POST repos/<owner>/<repo>/issues/<parent>/sub_issues -F sub_issue_id=<child-db-id>` (database id, as in **Blocking** below). Without sub-issues, put `Part of #<parent>` at the top of the child body.
- **Comment on an issue**: `gh issue comment <number> --body "..."`
- **Apply / remove labels**: `gh issue edit <number> --add-label "..."` / `--remove-label "..."`
- **Close**: `gh issue close <number> --comment "..."`

Infer the repo from `git remote -v`; `gh` does this automatically when run inside a clone.

## Pull requests as a triage surface

**PRs as a request surface: no.** _(Set to `yes` if this repo treats external PRs as feature requests; `/triage` reads this flag.)_

When set to `yes`, PRs run through the same labels and states as issues, using the `gh pr` equivalents:

- **Read a PR**: `gh pr view <number> --comments` and `gh pr diff <number>` for the diff.
- **List external PRs for triage**: `gh api --paginate 'repos/{owner}/{repo}/pulls?state=open' --jq '.[] | select(.author_association | IN("OWNER","MEMBER","COLLABORATOR") | not) | {number, title, author: .user.login, author_association, labels: [.labels[].name]}'`.
- **Comment / label / close**: `gh pr comment`, `gh pr edit --add-label`/`--remove-label`, `gh pr close`.

GitHub shares one number space across issues and PRs, so a bare `#42` may be either: resolve with `gh pr view 42` and fall back to `gh issue view 42`.

## When a skill says "publish to the issue tracker"

Create a GitHub issue.

## When a skill says "fetch the relevant ticket"

Read it as in **Read an issue** above.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a single issue with **child** issues as tickets.

- **Map**: a single issue labelled `wayfinder:map`, holding the Notes / Decisions-so-far / Fog body. `gh issue create --label wayfinder:map`.
- **Child ticket**: an issue linked to the map as a GitHub sub-issue (see **Make an issue a sub-issue of a parent**). Where sub-issues aren't enabled, add the child to a task list in the map body and put `Part of #<map>` at the top of the child body. Labels: `wayfinder:<type>` (`research`/`prototype`/`grilling`/`task`). Once claimed, the ticket is assigned to the driving dev.
- **Blocking**: GitHub's **native issue dependencies**, the canonical, UI-visible representation. Add an edge with `gh api --method POST repos/<owner>/<repo>/issues/<child>/dependencies/blocked_by -F issue_id=<blocker-db-id>`, where `<blocker-db-id>` is the blocker's numeric **database id** (`gh api repos/<owner>/<repo>/issues/<n> --jq .id`, _not_ the `#number` or `node_id`). GitHub reports `issue_dependencies_summary.blocked_by` (open blockers only, the live gate). Where dependencies aren't available, fall back to a `Blocked by: #<n>, #<n>` line at the top of the child body. A ticket is unblocked when every blocker is closed.
- **Frontier query**: list the map's open children (`gh issue list --state open`, scoped to the map's sub-issues / task list), drop any with an open blocker (`issue_dependencies_summary.blocked_by > 0`, or an open issue in the `Blocked by` line) or an assignee; first in map order wins.
- **Claim**: `gh issue edit <n> --add-assignee @me`, the session's first write.
- **Resolve**: `gh issue comment <n> --body "<answer>"`, then `gh issue close <n>`, then append a context pointer (gist + link) to the map's Decisions-so-far.

## Claiming and handing over (two agents, one repo)

Claude Code and Codex both work this repo and cannot see each other's sessions. The issue is the shared memory.

During the control-plane trial, threads running or launched by `/role` follow this file except for the relaxations quoted in [ADR 0006](../adr/0006-control-plane-experiment.md) §4.

- **Before touching code**, check the issue has no assignee and no `in progress` comment from the other agent. Then `gh issue edit <n> --add-assignee @me` and comment `Taking this: <branch name>`.
- **Branch and worktree per issue**, never on `main`: `claude/<n>-<slug>` or `codex/<n>-<slug>` from `origin/main` (never from another PR's branch), in its own git worktree at `E:/Python Projects/bahamberim-<n>` (`git worktree add "E:/Python Projects/bahamberim-<n>" -b <branch> origin/main`, then `npm ci` there). A T3 worker already in a linked worktree on a non-`main` branch reuses that directory, creating the issue branch from `origin/main` (or the dispatcher SHA) when on a `t3/...` placeholder or detached HEAD; the sibling path remains the manual-session default. The main checkout at `E:\Python Projects\BahamBerim` stays on `main`; only `scripts/board.mjs --refresh` fast-forwards it, and it removes the worktrees of merged PRs (`scripts/worktree-gc.mjs`).
- **Open a PR** with `Closes #<n>` using `.github/pull_request_template.md`. CI must be green. `Closes` is a claim that every acceptance criterion is met. If one is not, because it needs something only the owner can provide, create that owner ticket first (see `docs/agents/triage-labels.md`, "Owner-only prerequisites"), move the criterion there, and reference it in the PR; or keep the PR a draft. Never write "not verified" in a PR body without a linked owner ticket.
- **Review by risk**: run `/code-review` on your own branch before opening the PR. The other agent reviews only risky PRs (auth, mail, migrations, `src/lib/core`, deploy). See "Review loop" below. Merging is done only by the `merge-pass` skill (see "Merging" below).
- **Hand over** by commenting what is done, what is left, and the branch name, then swapping the `agent:*` label and removing yourself as assignee.
- **Deploy** only from `main`, by Codex, following `.agents/skills/liara-deploy/SKILL.md`. A deploy needs no issue and no PR; it is recorded as a GitHub release tagged `deploy-v<liara release number>` on the deployed commit (`.agents/skills/liara-deploy/SKILL.md` §7). Only edit `docs/liara-deployment.md` when a live-state fact changes, and do that inside the PR that changes it.

### Fetch serialization for dispatched batches

The dispatcher fetches once before launching workers and includes `dispatcher fetched at <sha>` in each brief. That fetch is the serialization point: workers branch from that SHA, use it as their main merge/review base, and use the supplied PR refs without fetching again (including `git pull` or `board.mjs --refresh`). If a required ref is missing or a merge advances main, return to the dispatcher for a new batch snapshot. Without this convention, the skills retain their existing fetch and manual-worktree behaviour.

## Running the loop

The owner types `/next` in either agent (`.agents/skills/next/SKILL.md`). One tick refreshes and reads the board (`node scripts/board.mjs --me claude|codex --refresh`), does the one step the board names, and stops. The board groups open PRs by who acts (yours, theirs, the owner, merge, CI) and ends with `next:` and its reason. Typing `/next` again does the next step; `/next queue` keeps PRs moving without pulling a ticket. To work a specific PR, the owner runs the step skill directly: `/fix-pr <n>`, `/review-pr <n>`, `/merge-pass`, `/pull-ticket`. All five live in `.agents/skills/`.

Every tick ends with three lines: `Did | Nothing to do | Waiting on you | Paused: <the step in words>`, `Result: <what changed, with proof>`, `You: <owner items or "nothing">`. The first word tells a loop whether to call again. The `paused` label on any open issue stops every tick.

### PR states

The board prints `Mode:` from the roadmap issue's `mode:*` labels and reads `control-plane/modes.yml` and `routing.yml` as two-level scalar maps (comments allowed; lists, quoted values, deeper nesting and unknown keys are errors). With neither folder nor label it prints `Mode: none (control plane absent)` and preserves the existing decisions. With the folder present, no mode label produces `Mode: INVALID (no mode label on the roadmap issue)`. Missing or multiple labels, an unknown mode, unreadable or malformed files, or a label without the folder produce `INVALID` and block merge, deploy and pull recommendations while fixes and reviews remain available. The selected mode's `pull`, `merge` and `deploy` fields govern those actions: `none` holds them; `merge: low-risk` permits only PRs with no risky areas. `monitoring`, `enter` and `leave` describe the mode without executing commands. `priority:now` tickets lead the queue with a `now` marker, then retain wave/number order; `--json` includes `mode` and the routing map for dispatchers. The agent names remain `claude` and `codex`.

The board classifies every open PR into exactly one state with one owner. A PR in a state this table does not name is a bug in the loop: the agent opens an `area:loop` issue instead of improvising.

| State | Signal | Owner | Moved by |
| --- | --- | --- | --- |
| needs fix | conflicts with `main`, red `checks`/`e2e` on head, `changes-requested`, an unanswered review thread, no open `Closes` issue, or `blocked` from the merge pass. A `dependabot/` branch with conflicts or red CI is "needs fix" for whichever agent reads the board | the implementer (branch prefix); for dependabot, the reading agent | `fix-pr` |
| unknown branch | prefix neither `claude/`, `codex/` nor `dependabot/` | the reading agent | `fix-pr` adopts it or marks it superseded |
| draft | `isDraft` | the implementer | finish and mark ready |
| needs review | `needs-review` without the other agent's `approved-by:*`, a risky diff without it, or `approved-by:*` with answered threads still unresolved. Round 3 and later are re-checks of the fixes, not owner items | the other agent | `review-pr` |
| needs info | `needs-info` | owner | answer, remove the label |
| needs go | `needs-go`, or a diff in migrations, auth, mail budget or production config (paths: merge-pass §2), with no owner comment starting `go` | owner | comment `go` |
| superseded | a `dependabot/` or unknown-prefix PR labelled `blocked`, nothing else wrong, last comment starting "Superseded by" or "Tracked in": an agent wanted to close it and was not allowed to | owner (until agents may close PRs, owner-checklist) | `gh pr close` |
| ci running | a required check still pending | CI | wait |
| mergeable | none of the above; "behind `main`" is noted, and the merge pass updates the branch itself | merge | `merge-pass` |

"Superseded" is checked first, then a `dependabot/` branch: without a fix reason it is "ci running" or "mergeable" (merge-pass §3b decides). For the rest, precedence is top to bottom: a PR with conflicts and `needs-go` is "needs fix" first. Only "needs info", "needs go", "superseded" and the `paused` label stop at the owner, plus `needs-info` issues assigned to them; `node scripts/board.mjs --owner` prints those as sentences with the action spelled out, and nothing else the loop writes to the owner may use another format (`next` §4).

Approval is a label, not a GitHub review: both agents push under the owner's account and GitHub refuses to approve one's own PR. `approved-by:claude` / `approved-by:codex` means "reviewed, nothing blocking"; `changes-requested` means the implementer has threads to answer; `needs-go` means the owner must comment `go`. `docs/agents/owner-checklist.md` lists what the owner does to make real reviews possible later.

## Review loop

Review happens on the PR, not in chat, so each agent finds it in its next session.

1. **Self-review first.** The implementer runs `/code-review` on its branch and fixes what it finds before opening the PR. CI must be green.
2. **Is it risky?** Auth, mail, migrations, `src/lib/core`, or deploy-related: label the PR `needs-review` and stop. Otherwise the PR goes straight to the merge pass.
3. **Reviewer** (the other agent) leaves findings as PR review comments, one thread per finding, and runs `interrogate` or `blast-radius` when the diff warrants it. It ends by labelling the PR `approved-by:<reviewer>` or `changes-requested` (GitHub's Approve is unavailable on a shared account; see "Running the loop").
4. **Implementer** fixes, pushes, replies `fixed in <sha>` on each thread, and swaps `changes-requested` for `needs-review` (`fix-pr`).
5. **Reviewer** re-checks only the threads marked fixed (`review-pr` round 2 and later). Approve, or request changes again. Rounds are not capped: clean fixes are approved by the reviewer however many it took.
6. **Escalation, not exhaustion.** The owner is brought in only when one thread is still disputed after the implementer has answered it twice, or when a round after the second finds a new blocking defect. Then the reviewer labels `needs-info`, assigns the owner, and writes one comment: what is stuck, the yes/no the owner decides, the recommended answer, both positions. The implementer pulls its next ticket.

The owner sees one PR state: "waiting on owner" in the tick summary, which needs a `go` comment, an answer, a close, or the `paused` label removed. Everything else moves on the next tick.

## Merging

No one types `gh pr merge` by hand. The owner says "run the merge pass" to either agent, which invokes the `merge-pass` skill in `.agents/skills/merge-pass/SKILL.md`. The skill walks open PRs in number order and merges each one that is not a draft, closes an open issue, has green `checks` and `e2e`, has no conflicts, carries the other agent's `approved-by:*` label when the diff is risky, and carries an owner `go` comment when the diff touches migrations, auth, the mail budget, production configuration, or a new external service (dependency, env var, outbound hostname). Deploy tooling needs the review but no go. The path lists live in merge-pass §2 only. A branch that is only behind `main` is updated by the pass itself. Each PR that fails gets one comment in two plain sentences (what is stuck, what to do) and a label that routes it: `blocked` plus the implementer's `agent:*` label, `needs-review` plus the reviewer's label, or `needs-go` with the owner assigned. The pass ends with a table; only the rows marked "waiting on owner" need the owner, and each row says what to do.

A `go` is a PR comment by the owner whose first word is `go`. Give it after reading the PR's "Risks / blast radius" section, then ask for the pass again.

## Picking your next ticket (pull, not push)

The owner does not route tickets. Each agent pulls its own, in this order:

1. Lowest `wave:*` label first (`wave:1` before `wave:2`), then lowest issue number.
2. Only issues labelled `ready-for-agent` and your own `agent:*` label, with no assignee, not labelled `blocked`, and with no open blocker in GitHub's issue dependencies.
3. Phase 0 only (`phase:0-harden`) until the owner says otherwise.

The board applies these rules and prints the queue (`node scripts/board.mjs --me claude|codex`, `queue:` line); `pull-ticket` claims the first entry. It also checks GitHub's issue dependencies (`issue_dependencies_summary.blocked_by`) for the first three.

Hold at most **two** tickets in progress and never a third because it looks small. A ticket counts as in progress while it has no PR, or its PR is back with you for a fix; a finished PR waiting on the other agent, the owner or the merge pass frees its slot (the board marks it `slot free`). If the other agent has PRs waiting for your review, the board routes you there before pulling.

**The queue closes when the owner is behind.** When a PR of yours has waited on the owner (a `go` or an answer) with no activity for `STALE_OWNER_DAYS` (`scripts/board.mjs`), the board's `next:` is `nothing` with that reason instead of `pull-ticket`. Finished work was piling up faster than it could be read; the loop keeps fixing, reviewing and merging, and pulls again once that PR moves.

## What needs the owner

Only these reach the owner; everything else is an agent's call. `node scripts/board.mjs --owner` lists them as sentences, each with the click or command:

- A PR labelled `needs-go` (migrations, auth, mail budget, production config, or a new external service): read "Risks / blast radius" and comment `go` on the PR before it merges. The deploy step reads that comment and does not ask again.
- An issue or PR labelled `needs-info` and assigned to the owner: answer the question in a comment and remove the label. The comment that asked it carries the recommended answer.
- Typing `/next` in either agent when there is time to spend; nothing else needs routing. The `paused` label on any open issue stops every tick until removed.
- A `ready-for-human` issue, and anything that would be slow or costly to undo.
- **Deciding to deploy.** `node scripts/board.mjs --deploy` (also at the end of `--owner`) lists the PRs merged to `main` since the last `deploy-v<n>` release, split into user-visible changes and internal work, says whether a deploy is worth it (user-visible changes on a green `main`), and names what to check first (a migration, a configuration change). To deploy, tell Codex "deploy main"; it follows `.agents/skills/liara-deploy/SKILL.md` and records the release.
- Not the owner's: Dependabot PRs (the merge pass merges green bumps, `fix-pr` merges `main` into a conflicting one, a major bump becomes a `needs-triage` issue), branches behind `main`, review rounds after the second, unknown branch prefixes, stale PR bodies. An agent that hands the owner one of these has a loop bug to file (`next` §5).

Bookmarks and the one-time setup steps are in `docs/agents/owner-checklist.md`.

A ticket an agent cannot start because a decision is missing gets the `blocked` label and one comment naming the decision; the agent then pulls the next ticket.
