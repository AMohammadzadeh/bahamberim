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

## Shared queue

[ADR 0008](../adr/0008-shared-queue.md) replaces the two-provider trial. The available model drives one primary session. Record decisions and handoffs on GitHub so another session can resume.

| Command | Scope |
| --- | --- |
| /plan | Prepare a ticket with acceptance examples and blockers |
| /work | Complete one eligible assignment through its next handoff |
| /review | Independently review one PR in a fresh session |
| /ship | Run the merge checklist within the authorized scope |
| /status | Read the board and owner decisions |

### Running the loop

Use `node scripts/board.mjs`. Legacy `--me` is display-only. The board decides the next action. /next still performs a single step. Stop on pause. Recheck mode before pulling, merging or deploying. Freeze or an invalid mode prohibits all three. No standing workers or automatic deployment.

### Claiming and handing over

Use /pull-ticket for the first eligible issue. Phase 0 remains the default. Owner priority comes first, then wave and issue number. The two active implementation slots are shared. Check assignees, blockers and comments before claiming. Record `Taking this: work/<n>-<slug>` with a unique session reference. Recheck the claim before editing. A losing claimant stops without unassigning a shared account.

One worktree per issue from origin/main. Keep existing branches and T3 worktrees. Before resuming a legacy PR, check for ongoing work, preserve local edits and record the takeover on the issue. If another session is active, leave it alone. For handoff record completed work, remaining checks, branch and head, push authorized commits and release the assignment only when safe. An open linked PR prevents a duplicate ticket pull.

### PR states

| State in precedence order | Condition | Action |
| --- | --- | --- |
| Superseded | Blocked foreign or bot PR with a closing explanation and no fix | Owner closes |
| Needs info | needs-info, including a disputed review | Owner answers |
| Unknown branch | Outside work/, legacy prefixes and Dependabot | Inspect in /fix-pr |
| Needs fix | Conflict, CI failure, changes requested, unanswered threads, missing open issue or outstanding block | /fix-pr. Bot PRs need no issue |
| Draft | Work in progress | Finish before marking ready |
| Needs review | Risky paths, needs-review, legacy approval, previous verdict without current approval, or unresolved answered threads | Fresh /review, including for risky bot PRs |
| Needs go | Owner gate without go | Owner decides |
| CI running | Required checks incomplete | Wait |
| Mergeable | All above clear | /merge-pass checks mode, integration risks and checklist |

### Review loop

The ordering in [board.mjs](../../scripts/board.mjs) is authoritative. Follow /fix-pr for conflicts, red checks or findings. Keep a draft until all acceptance criteria are met or owner prerequisites are split per [triage-labels.md](triage-labels.md). Use the PR template and Closes #<n>. Run self-review and verify-bahamberim before opening.

Risky changes and explicit review requests need /review. Hand off the number and SHA to a fresh session that did no implementation or fixes. Prefer a different provider when available. A fresh same-provider session is valid. Without a reviewer leave the PR waiting. Only that reviewer may record independent approval per /review-pr. A new head requires another review. The shared login cannot verify separation. Never use a provider label or self-review as evidence.

### Merging

Only /merge-pass may merge. Its sections 2 and 3 define risk, staging evidence, CI and owner gates. Never infer owner go from a review. Deployment stays with Codex on main and requires explicit owner authorization.

## What needs the owner

Only these reach the owner; everything else is an agent's call. `node scripts/board.mjs --owner` lists them as sentences, each with the click or command:

- A PR labelled `needs-go` (migrations, auth, mail budget, production config, or a new external service): read "Risks / blast radius" and comment `go` on the PR before it merges. The deploy step reads that comment and does not ask again.
- An issue or PR labelled `needs-info` and assigned to the owner: answer the question in a comment and remove the label. The comment that asked it carries the recommended answer.
- Typing `/work` in the primary session when there is time to spend; nothing else needs routing. The `paused` label on any open issue stops every tick until removed.
- A `ready-for-human` issue, and anything that would be slow or costly to undo.
- **Deciding to deploy.** `node scripts/board.mjs --deploy` (also at the end of `--owner`) lists the PRs merged to `main` since the last `deploy-v<n>` release, split into user-visible changes and internal work, says whether a deploy is worth it (user-visible changes on a green `main`), and names what to check first (a migration, a configuration change). To deploy, tell Codex "deploy main"; it follows `.agents/skills/liara-deploy/SKILL.md` and records the release.
- Not the owner's: Dependabot PRs (the merge pass merges green bumps, `fix-pr` merges `main` into a conflicting one, a major bump becomes a `needs-triage` issue), branches behind `main`, review rounds after the second, unknown branch prefixes, stale PR bodies. An agent that hands the owner one of these has a loop bug to file (`next` §5).

Bookmarks and the one-time setup steps are in `docs/agents/owner-checklist.md`.

A ticket an agent cannot start because a decision is missing gets the `blocked` label and one comment naming the decision; the agent then pulls the next ticket.
