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

`git worktree list`; `cd` into the PR's worktree, or create one: `git worktree add "E:/Python Projects/bahamberim-<issue>" <branch>`. `git pull` the branch.

## 2. Clear each reason, in this order

**conflicts with main.** `git merge origin/main` (a merge commit, the repo's method), resolve, keep both sides' intent, run the tests the conflict touched.

**CI failed on head.** `gh run list --branch <branch> --limit 1`, then `gh run view <id> --log-failed`. Fix the cause, not the test, unless the test asserted old behaviour.

**changes-requested, unanswered threads.** For every thread the board lists as `open` or `BLOCKING`: fix the code, or reply why not. One disagreement per thread is allowed; a second round on the same thread goes to the owner (the reviewer handles that). Reply on each thread with the first comment's `databaseId` after pushing:

```bash
gh api --method POST repos/AMohammadzadeh/bahamberim/pulls/<n>/comments/<databaseId>/replies -f body="fixed in <sha>"
```

Leave threads unresolved; the reviewer resolves them.

**no Closes #<open issue>.** Edit the body so it starts with `Closes #<n>` for an open issue; if the work spans more, `Refs #<m>`.

**blocked by the merge pass.** Read the last merge-pass comment on the PR; it lists failed checklist lines by number. Clear each one here.

## 3. Verify, push, relabel

Run `verify-bahamberim` (`.agents/skills/verify-bahamberim/SKILL.md`), paste the result in a PR comment or the body's "How verified", commit, push.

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
status: DID_WORK
step: fix-pr #<n>
did: <reasons cleared, sha, verify result; what is NOT verified>
owner: <a go or answer still needed, or "nothing">
```
