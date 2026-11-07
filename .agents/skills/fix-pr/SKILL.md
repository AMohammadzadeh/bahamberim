---
name: fix-pr
description: Bring one of my open BahamBerim PRs back to mergeable: answer review threads, resolve conflicts with main, fix a red CI run, add the missing Closes link, or clear a merge-pass block. Run as `/fix-pr <n>`, or from /next when the board says `fix-pr #n`.
disable-model-invocation: true
---

# /fix-pr

Takes a PR number. Without one, the lowest-numbered PR the board marks `fix-pr` for me. `ME` is `claude` in Claude Code and `codex` in Codex.

```bash
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME --pr <n>
```

The `why` line names every reason the PR is not mergeable. The PR is done when the board no longer marks it `fix-pr`.

## 1. Worktree

When the brief says "dispatcher fetched at `<sha>`", use that SHA as the `origin/main` base for new branches and merges, and do not run `git fetch` (including implicit fetches through `git pull` or `board.mjs --refresh`); use the refs the dispatcher supplied. Otherwise fetch as today. If a required PR ref is missing, return to the dispatcher for it. This is the batch serialization point described in `docs/agents/issue-tracker.md`.

Compare `git rev-parse --path-format=absolute --git-common-dir` with `git rev-parse --path-format=absolute --git-dir`, and read `git branch --show-current`. If the directories differ and the branch is not `main`, use the current directory and skip `git worktree add` everywhere below, including the Dependabot case. Read the PR's `headRefName` (`gh pr view <n> --json headRefName --jq .headRefName`) and check out that exact branch in the current worktree: `git fetch origin <headRefName> && git checkout <headRefName>`. When the dispatcher supplied the batch refs, skip the fetch and check out the supplied PR head branch directly. This also applies on a `t3/...` branch or detached HEAD: fix the PR's own branch rather than creating a differently named issue branch. If Git reports that the branch is checked out in another worktree, return to the dispatcher. Preserve uncommitted work before switching and run `npm ci` if `node_modules` is missing. Otherwise use the existing path selection:

`git worktree list`; `cd` into the PR's worktree, or create one: `git worktree add "E:/Python Projects/bahamberim-<issue>" <branch>` and `npm ci` in it (the pre-push hook refuses a worktree without `node_modules`). In either path, `git pull` the branch unless the dispatcher supplied the batch refs; in that case merge the supplied remote PR ref without fetching.

## 2. Clear each reason, in this order

**conflicts with main.** `git merge origin/main` (a merge commit, the repo's method), resolve, keep both sides' intent, run the tests the conflict touched.

**CI failed on head.** `gh run list --branch <branch> --limit 1`, then `gh run view <id> --log-failed`. Fix the cause, not the test, unless the test asserted old behaviour.

**changes-requested, unanswered threads.** For every thread the board lists as `open` or `BLOCKING`: fix the code, or reply why not. You may disagree twice on the same thread; after that the reviewer takes it to the owner with both positions (review-pr §1). Reply on each thread with the first comment's `databaseId` after pushing:

```bash
gh api --method POST repos/AMohammadzadeh/bahamberim/pulls/<n>/comments/<databaseId>/replies -f body="fixed in <sha>"
```

Leave threads unresolved; the reviewer resolves them.

**no Closes #<open issue>.** Edit the body so it starts with `Closes #<n>` for an open issue; if the work spans more, `Refs #<m>`.

**blocked by the merge pass.** Read the last merge-pass comment on the PR; it says what is stuck and what to do, with checklist line numbers in parentheses. Clear each one here. A stale "not verified" paragraph in the body is replaced with the current evidence (run id, result), or linked to the owner issue that carries the remaining check.

**a dependabot PR** (branch `dependabot/`, `by dependabot`) with conflicts or red CI: `git fetch origin <branch> && git worktree add "E:/Python Projects/bahamberim-pr<n>" <branch>`, `git merge --no-edit origin/main`, fix the lockfile conflict by re-running `npm install` for the bumped packages only, run `npm test`, push. Dependabot stops touching a branch someone pushed to; that is intended. Red CI that the merge does not cure means the bump itself breaks something: open an issue "Upgrade <package> to <version>" labelled `needs-triage`, `agent:codex`, comment "Tracked in #<issue>" on the PR, label it `blocked`.

**unknown branch** (prefix neither `claude/`, `codex/` nor `dependabot/`): read the PR. If it closes an open issue, adopt it: comment "Adopted by ME; continuing on <branch>" and add `agent:ME`; from here it is an ordinary PR of mine. If it is superseded or abandoned (its issue closed, or a newer PR covers it), comment "Superseded by #<n>" (those exact first words; the board reads them) and close it (`gh pr close <n>`); if closing is refused by your harness, label it `blocked` and leave the comment as the last one; the board then shows it as "superseded" in the owner view with the close command, and stops routing it to you.

## 3. Verify, push, relabel

Run `verify-bahamberim` (`.agents/skills/verify-bahamberim/SKILL.md`) for what the fix changed: its changed-path classification decides, so a body-only or docs-only fix runs `npm run check:docs` and nothing more. Paste the result in a PR comment or the body's "How verified", commit, push.

```bash
gh pr edit <n> --remove-label changes-requested --remove-label blocked
```

When threads were answered, or the board lists a risky area for the PR, the other agent looks again: `gh pr edit <n> --add-label needs-review`. Then:

```bash
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME --pr <n>
```

Done when the board's `next` for this PR is `review-pr`, `merge-pass`, `wait` (CI running) or `owner`. If it still says `fix-pr`, continue at step 2.

## Summary

```
Did: fixed PR #<n>
Result: <reasons cleared, sha, verify result; what is NOT verified>
You: <a go or answer still needed, in the next skill's §4 format; or "nothing">
```
