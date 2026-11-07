---
name: review-pr
description: Review the other agent's BahamBerim PR as a numbered round, post findings as one review with a thread per finding, resolve threads it fixed, then label approved-by:ME or changes-requested. Run as `/review-pr <n>`, or from /next when the board says `review-pr #n`.
disable-model-invocation: true
---

# /review-pr

Takes a PR number. Without one, the lowest-numbered PR the board marks `review-pr` for me. `ME` is `claude` or `codex`; the PR's branch prefix must be the other agent's. This skill posts review comments and labels; it never edits the PR's code.

```bash
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME --pr <n>
```

## 1. Which round

`rounds` on the board counts reviews whose body starts with `[review round` (both agents post under one login, so the marker is the count). This review is round `rounds + 1`.

A round is a full read only the first time. From round 2 on, the review is a re-check of the threads the board lists as `answered`, and it ends in approval when nothing new blocks. There is no round limit and no hand-over for "rounds used": fixes that land cleanly are approved by the reviewer, however many rounds it took.

The owner is brought in only when the same thread is still disputed after the implementer has answered it twice, or when round 3 or later turns up a new blocking finding. Then, instead of a review:

```bash
gh pr edit <n> --add-label needs-info --remove-label needs-review --add-assignee AMohammadzadeh
gh pr comment <n> --body "<what is stuck, one sentence>. <What the owner decides, one sentence, as a yes/no or A/B>. Recommended: <A or B, and why in one sentence>. Position of ME: ... Position of <other>: ..."
```

Stop with the summary.

## 2. Read the diff

When `git rev-parse --path-format=absolute --git-common-dir` differs from `git rev-parse --path-format=absolute --git-dir` and the current branch is not `main`, reuse the current directory for the review instead of adding a worktree; preserve uncommitted work before checking out the PR head. When the brief says "dispatcher fetched at `<sha>`", use that base and the supplied PR ref without fetching; ask the dispatcher for a missing ref. Otherwise use the fetch below and the existing worktree path below.

```bash
git fetch -q origin <branch>
git diff origin/main...origin/<branch> --stat
```

Round 1: run `/code-review` against `origin/main` on the branch (a worktree, `git worktree add ... origin/<branch>`, or `gh pr diff <n>` when the review is doc-only). For a diff in a risky area (merge-pass §2 table), also run `/interrogate` or `/blast-radius` when anything in it worries you, and check the PR's "How verified" against `verify-bahamberim`: a claim with no command and result behind it is a finding.

Round 2 and later: re-check only the threads the board lists as `answered` (last comment `fixed in <sha>`): read the sha's diff for each. New findings outside those threads are allowed only when the fix introduced them. A PR that is already `approved-by:ME` but still has unresolved answered threads comes back here too: re-check and resolve them, no new review needed unless a fix is wrong.

## 3. Post one review

`gh pr review --approve` fails on this account (same login as the author). Create the review with the API, event `COMMENT`, one comment thread per finding, body starting with the round marker:

```bash
cat > /tmp/review.json <<'JSON'
{"event":"COMMENT","body":"[review round 1] <one line verdict>",
 "comments":[{"path":"src/lib/x.ts","line":42,"side":"RIGHT","body":"blocking: <what and why>"}]}
JSON
gh api --method POST repos/AMohammadzadeh/bahamberim/pulls/<n>/reviews --input /tmp/review.json
```

A finding that must change before merge starts with `blocking:`; everything else is a suggestion. Resolve every previous thread that is now fixed:

```bash
gh api graphql -f query='mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{isResolved}}}' -F id=<thread id from the board>
```

## 4. Label

```bash
gh pr edit <n> --add-label approved-by:ME --remove-label needs-review        # no blocking findings
gh pr edit <n> --add-label changes-requested --remove-label needs-review     # blocking findings
```

Done when `node scripts/board.mjs --me ME --pr <n>` shows the new round count and the PR's `next` is no longer `review-pr` for me.

## Summary

```
Did: reviewed PR #<n>, round <k>
Result: <b> blocking and <s> suggestions, label <approved-by:ME | changes-requested | needs-info>; tests run: <which, or none>
You: <a go still needed, or the question asked, in the next skill's §4 format; or "nothing">
```
