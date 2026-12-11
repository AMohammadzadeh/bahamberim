---
name: review-pr
description: Independently review a PR in a fresh session and record a verdict on its exact commit.
disable-model-invocation: true
---

# /review-pr

Use a fresh session with no implementation or fix history for this PR. Stop and hand off if this is the implementing session. Use the named PR or the first review on the shared board. Capture its full head SHA and verify your checkout matches it.

```bash
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --pr <n>
```

## 1. Which round

`rounds` on the board counts reviews whose body starts with `[review round` (both agents post under one login, so the marker is the count). This review is round `rounds + 1`.

Review the full diff on the first round and whenever prior evidence is missing. On later rounds read all changes since the last reviewed SHA, including conflict resolutions, and recheck answered threads.

The owner is brought in only when the same thread is still disputed after the implementer has answered it twice, or when round 3 or later turns up a new blocking finding. Then, instead of a review:

```bash
gh pr edit <n> --add-label needs-info --remove-label needs-review --add-assignee AMohammadzadeh
gh pr comment <n> --body "<what is stuck, one sentence>. <What the owner decides, one sentence, as a yes/no or A/B>. Recommended: <A or B, and why in one sentence>. Reviewer position ... Implementer position ..."
```

Stop with the summary.

## 2. Read the diff

When `git rev-parse --path-format=absolute --git-common-dir` differs from `git rev-parse --path-format=absolute --git-dir` and the current branch is not `main`, reuse the current directory for the review instead of adding a worktree; preserve uncommitted work before checking out the PR head. Fetch origin/main and verify the current PR head when applicable.

```bash
git fetch -q origin <branch>
git diff origin/main...origin/<branch> --stat
```

Round 1: run `/code-review` against `origin/main` on the branch (a worktree, `git worktree add ... origin/<branch>`, or `gh pr diff <n>` when the review is doc-only). For a diff in a risky area (merge-pass §2 table), also run `/interrogate` or `/blast-radius` when anything in it worries you, and check the PR's "How verified" against `verify-bahamberim`: a claim with no command and result behind it is a finding.

Resolve only verified fixes. Recheck the head before posting. Restart if it changed.

## 3. Post one review

`gh pr review --approve` fails on this account (same login as the author). Create the review with the API, event `COMMENT`, one comment thread per finding, body starting with the round marker:

```bash
cat > /tmp/review.json <<'JSON'
{"event":"COMMENT","commit_id":"<full reviewed SHA>","body":"[review round 1] changes requested",
 "comments":[{"path":"src/lib/x.ts","line":42,"side":"RIGHT","body":"blocking: <what and why>"}]}
JSON
gh api --method POST repos/AMohammadzadeh/bahamberim/pulls/<n>/reviews --input /tmp/review.json
```

For a clean verdict set the entire body to `[review round N] independent approval` with the actual round number. Omit comments when there are no findings. Only use this verdict after independent review. The board verifies the submitting account, verdict, state and exact commit.

A finding that must change before merge starts with `blocking:`; everything else is a suggestion. Resolve every previous thread that is now fixed:

```bash
gh api graphql -f query='mutation($id:ID!){resolveReviewThread(input:{threadId:$id}){thread{isResolved}}}' -F id=<thread id from the board>
```

## 4. Label

```bash
gh pr edit <n> --remove-label changes-requested --remove-label needs-review        # no blocking findings
gh pr edit <n> --add-label changes-requested --remove-label needs-review     # blocking findings
```

Done when `node scripts/board.mjs --pr <n>` shows the new round count and the PR's `next` is no longer `review-pr` for me.

## Summary

```
Did: reviewed PR #<n>, round <k>
Result: <b> blocking and <s> suggestions, verdict <independent approval | changes requested | needs info>; tests run: <which, or none>
You: <a go still needed, or the question asked, in the next skill's §4 format; or "nothing">
```
