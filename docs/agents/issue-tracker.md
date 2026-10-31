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

- **Before touching code**, check the issue has no assignee and no `in progress` comment from the other agent. Then `gh issue edit <n> --add-assignee @me` and comment `Taking this: <branch name>`.
- **Branch and worktree per issue**, never on `main`: `claude/<n>-<slug>` or `codex/<n>-<slug>`, in its own git worktree (`git worktree add ../bahamberim-<n> -b <branch>`). The main checkout at `E:\Python Projects\BahamBerim` stays on `main` and is only pulled, never edited directly.
- **Open a PR** with `Closes #<n>` using `.github/pull_request_template.md`. CI must be green.
- **Review by risk**: run `/code-review` on your own branch before opening the PR. The other agent reviews only risky PRs (auth, mail, migrations, `src/lib/core`, deploy). See "Review loop" below. Merging is done only by the `merge-pass` skill (see "Merging" below).
- **Hand over** by commenting what is done, what is left, and the branch name, then swapping the `agent:*` label and removing yourself as assignee.
- **Deploy** only from `main`, by Codex, following `.agents/skills/liara-deploy/SKILL.md`. A deploy needs no issue and no PR; it is recorded as a GitHub release tagged `deploy-v<liara release number>` on the deployed commit (`.agents/skills/liara-deploy/SKILL.md` §7). Only edit `docs/liara-deployment.md` when a live-state fact changes, and do that inside the PR that changes it.

## Running the loop

The owner types `/next` in either agent (`.agents/skills/next/SKILL.md`). The agent works out who it is from its branch prefix, then does the first step that applies and stops: fix its own PRs that have review comments, review the other agent's PRs labelled `needs-review`, run the merge pass, or pull its next ticket. Typing `/next` again does the next step. The owner never names a PR or a ticket.

`/next` takes a role: `implement`, `review`, `merge`, `queue` (fix, review, merge; no new tickets) or `all`. Each tick ends with a `status:` line (`DID_WORK`, `NOTHING_TO_DO`, `WAITING_ON_OWNER`, `PAUSED`), so a loop knows whether to call again. To run it unattended in Claude Code: `/loop 30m /next queue`. The loop stops itself when the status is `WAITING_ON_OWNER` or `PAUSED`; the owner acts, then starts it again. Adding the `paused` label to the roadmap issue #44 stops every loop at its next tick. Leave `implement` to attended runs until a week of its PRs have been boring.

Approval is a label, not a GitHub review: both agents push under the owner's account and GitHub refuses to approve one's own PR. `approved-by:claude` / `approved-by:codex` means "reviewed, nothing blocking"; `changes-requested` means the implementer has threads to answer; `needs-go` means the owner must comment `go`. `docs/agents/owner-checklist.md` lists what the owner does to make real reviews possible later.

## Review loop

Review happens on the PR, not in chat, so each agent finds it in its next session.

1. **Self-review first.** The implementer runs `/code-review` on its branch and fixes what it finds before opening the PR. CI must be green.
2. **Is it risky?** Auth, mail, migrations, `src/lib/core`, or deploy-related: label the PR `needs-review` and stop. Otherwise the PR goes straight to the owner to merge.
3. **Reviewer** (the other agent) leaves findings as PR review comments, one thread per finding, and runs `interrogate` or `blast-radius` when the diff warrants it. It ends by labelling the PR `approved-by:<reviewer>` or `changes-requested` (GitHub's Approve is unavailable on a shared account; see "Running the loop").
4. **Implementer** fixes, pushes, replies `fixed in <sha>` on each thread, and swaps `changes-requested` for `needs-review`. Owner prompt: `/next`.
5. **Reviewer** re-checks only the threads marked fixed. Approve, or one more Request changes.
6. **Two rounds maximum.** On a third round the reviewer labels the PR `needs-info`, assigns the owner, and writes both positions in one comment; the implementer pulls its next ticket.

The owner sees two PR states only: "waiting on owner" in the merge-pass table, which needs a `go` comment; or unresolved review comments, which they hand back with the prompt in step 4.

## Merging

No one types `gh pr merge` by hand. The owner says "run the merge pass" to either agent, which invokes the `merge-pass` skill in `.agents/skills/merge-pass/SKILL.md`. The skill walks open PRs in number order and merges each one that is not a draft, closes an open issue, has green `checks` and `e2e`, has no conflicts, carries the other agent's `approved-by:*` label when the diff is risky, and carries an owner `go` comment when the diff touches migrations, auth, the mail budget, deploy, or a new external service (dependency, env var, outbound hostname, `liara.json`). Each PR that fails gets one comment naming the missing items and a label that routes it: `blocked` plus the implementer's `agent:*` label, `needs-review` plus the reviewer's label, or `needs-info` with the owner assigned. The pass ends with a table; only the rows marked "waiting on owner" need the owner.

A `go` is a PR comment by the owner whose first word is `go`. Give it after reading the PR's "Risks / blast radius" section, then ask for the pass again.

## Picking your next ticket (pull, not push)

The owner does not route tickets. Each agent pulls its own, in this order:

1. Lowest `wave:*` label first (`wave:1` before `wave:2`), then lowest issue number.
2. Only issues labelled `ready-for-agent` and your own `agent:*` label, with no assignee, not labelled `blocked`, and with no open blocker in GitHub's issue dependencies.
3. Phase 0 only (`phase:0-harden`) until the owner says otherwise.

The query, for Claude (`agent:claude`) or Codex (`agent:codex`):

```bash
gh issue list --state open --label ready-for-agent --label "agent:claude" --label phase:0-harden \
  --json number,title,labels,assignees \
  --jq '[.[] | select(.assignees|length==0) | select([.labels[].name]|index("blocked")|not)
        | {n:.number, t:.title, w:([.labels[].name|select(startswith("wave:"))][0] // "wave:9")}]
        | sort_by(.w, .n) | .[0:3]'
```

Then confirm with `gh issue view <n> --json issue_dependencies_summary` that `blocked_by` is 0 before claiming. Hold at most **two** tickets in progress and never a third because it looks small; if the other agent has two PRs waiting for your review, review before pulling.

## What needs the owner

Only these reach the owner; everything else is an agent's call:

- A PR labelled `needs-go` (migrations, auth, mail budget, deploy, or a new external service): read "Risks / blast radius" and comment `go` on the PR before it merges. The deploy step reads that comment and does not ask again.
- An issue or PR labelled `needs-info` and assigned to the owner: answer the question in a comment and remove the label.
- Typing `/next` in either agent when there is time to spend; nothing else needs routing.
- A `ready-for-human` issue, and anything that would be slow or costly to undo.

Bookmarks and the one-time setup steps are in `docs/agents/owner-checklist.md`.

A ticket an agent cannot start because a decision is missing gets the `blocked` label and one comment naming the decision; the agent then pulls the next ticket.
