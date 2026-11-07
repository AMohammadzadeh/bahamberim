---
name: pull-ticket
description: Claim my next BahamBerim ticket from the board's queue, split out any owner-only prerequisite, implement it in its own worktree and open the PR with the right labels. Run as `/pull-ticket`, or from /next when the board says `pull-ticket #n`.
disable-model-invocation: true
---

# /pull-ticket

`ME` is `claude` or `codex`. Takes no argument; the board chooses the ticket (lowest wave, then lowest number, my label, `ready-for-agent`, unassigned, no open blocker, Phase 0 until the owner says otherwise).

```bash
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME
```

`Tickets: a of b slots used` counts the slots I hold. A ticket whose PR is finished and waiting on the other agent, the owner or the merge pass is marked `slot free` and does not count. The board's `next:` line already applies the two stops: both slots in use, or the queue closed because a PR of mine has waited on the owner for `STALE_OWNER_DAYS` (`scripts/board.mjs`) with no activity. When it says `nothing`, stop with `Nothing to do:` and its reason. Otherwise the ticket is the first in `Queue:`.

## 1. Claim

```bash
gh issue view <n> --json title,body,labels,assignees,comments
gh issue edit <n> --add-assignee @me
gh issue comment <n> --body "Taking this: ME/<n>-<slug>"
```

Re-read the issue after commenting. If the other agent commented `Taking this` seconds before you, remove yourself and take the next ticket in the queue.

## 2. Owner-only prerequisites

Read the brief for something only the owner can provide: a hosted service that does not exist, an account or key, a paid plan, a production setting, a legal or product decision. The tell is a phrase like "needs the owner's go-ahead", "once deployed", "after provisioning", "fit on Liara untested". If one exists and no owner ticket covers it, create that ticket now per `docs/agents/triage-labels.md` ("Owner-only prerequisites"), move the dependent criterion there, and comment the link on your ticket. Only then write code.

## 3. Implement

When the brief says "dispatcher fetched at `<sha>`", use that SHA as the `origin/main` base for new branches and merges, and do not run `git fetch` (including implicit fetches through `git pull` or `board.mjs --refresh`); use the refs the dispatcher supplied. Otherwise fetch as today. If a required PR ref is missing, return to the dispatcher for it. This is the batch serialization point described in `docs/agents/issue-tracker.md`.

Compare `git rev-parse --path-format=absolute --git-common-dir` with `git rev-parse --path-format=absolute --git-dir`, and read `git branch --show-current`. If the directories differ and the branch is not `main`, use the current directory and skip `git worktree add`. On a `t3/...` branch or detached HEAD, create the issue branch there with `git checkout -b ME/<n>-<slug> origin/main` (substitute the dispatcher SHA when supplied); preserve any uncommitted work before switching. On an existing issue branch, confirm it is the ticket's branch. Run `npm ci` if `node_modules` is missing. Otherwise use the manual-session path:

```bash
git worktree add "E:/Python Projects/bahamberim-<n>" -b ME/<n>-<slug> origin/main
cd "E:/Python Projects/bahamberim-<n>" && npm ci
```

Always from `origin/main` (or the dispatcher SHA), never from another PR's branch: a stacked PR re-conflicts every time `main` moves and waits for the PR under it. Manual sessions use `E:/Python Projects/bahamberim-<n>`; T3 sessions keep their supplied directory. `git worktree list --porcelain` lets `worktree-gc` and the other agent find either. The worktree is removed by `board.mjs --refresh` once the PR merges.

Run `/implement` on the ticket (with `/tdd` at the agreed seam), then self `/code-review` against `origin/main`, then `verify-bahamberim`. Commit with `Co-Authored-By` per the harness, push.

## 4. Open the PR

Body from `.github/pull_request_template.md`, first line `Closes #<n>`, "How verified" holding the real commands and results. Then label by the diff, per `.agents/skills/merge-pass/SKILL.md` §2:

- the board lists a risky area for the PR: `gh pr edit <pr> --add-label needs-review`
- the area needs an owner go, or §2's external-integration checks hit: also `--add-label needs-go --add-assignee AMohammadzadeh` and one comment naming exactly what was introduced and what `go` would authorise.

Done when `node scripts/board.mjs --me ME --pr <pr>` shows the PR with `next` of `review-pr`, `merge-pass`, `wait` or `owner`, never `fix-pr`.

## Summary

```
Did: started ticket #<n>, opened PR #<pr>
Result: <labels>; verify: <one line>; NOT verified: <what, if anything>
You: <needs-go reason or owner ticket in next §4 format, or "nothing">
```
