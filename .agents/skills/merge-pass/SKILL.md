---
name: merge-pass
description: Merge every open BahamBerim PR that passes the checklist, label and comment on the ones that do not, and report a table. Run when the owner asks for a merge pass; either agent may run it.
disable-model-invocation: true
---

# Merge pass

You are merging by checklist, not by judgment. If a PR fails any item, you do not merge it, you do not fix its code, and you do not argue with it in the comment. You record what is missing, route it to the agent whose step it is, and move on. Two exceptions you do fix here, because they need no judgment: a branch that is only behind `main` (update it, line 4), and a stale `blocked` label whose reason is gone (remove it). The owner reads only your final table, and only its "waiting on owner" rows.

Repository: `AMohammadzadeh/bahamberim`. Owner login: `AMohammadzadeh`. Merge method: merge commit (`gh pr merge --merge`); the repo deletes the branch itself.

## 1. Collect

When the brief says "dispatcher fetched at `<sha>`", use that SHA as the `origin/main` base for new branches and merges, and do not run `git fetch` (including implicit fetches through `git pull` or `board.mjs --refresh`); use the refs the dispatcher supplied. Otherwise fetch as today. If a required PR ref is missing, return to the dispatcher for it. This is the batch serialization point described in `docs/agents/issue-tracker.md`. After a merge moves `main`, return to the dispatcher for the next batch before another local branch update or refresh.

For the local fallback in checklist line 4, compare `git rev-parse --path-format=absolute --git-common-dir` with `git rev-parse --path-format=absolute --git-dir`. If they differ and the current branch is not `main`, use this directory instead of creating `E:/Python Projects/bahamberim-pr<n>`; preserve uncommitted work, check out the supplied PR branch here, and merge the base selected above. Otherwise use the existing fallback.

```bash
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME        # ME = claude or codex
gh pr view <n> --json body --jq .body                                 # per PR, for checklist line 2
```

The board gives every open PR its labels, draft flag, mergeable state, CI on head, risky areas (the table in §2, encoded in `RISKY` in the script), unresolved thread count, review rounds, owner `go` count and `Closes` targets. Walk the PRs whose `next` is `merge-pass` in ascending number; the others are already routed, and their `owner` column is your table's "waiting on" value. Re-run the board after each merge.

Walk the PRs in ascending number. After each merge `main` moves, so re-fetch `mergeable` for the next PR before deciding (`gh pr view <n> --json mergeable,mergeStateStatus`). GitHub reports `UNKNOWN` for a few seconds after `main` moves; re-fetch until it is not `UNKNOWN`, up to five times with a short pause.

## 2. Classify the diff

A PR is **risky** when any changed path matches:

| Area | Paths |
| --- | --- |
| migrations | `drizzle/**`, `drizzle.config.ts`, `src/lib/db/schema.ts` |
| auth | `src/lib/core/auth.ts`, `src/lib/core/credentials.ts`, `src/lib/core/throttle.ts`, `src/lib/session.ts`, `src/app/actions/auth.ts`, `src/app/actions/password-auth.ts` |
| mail budget | `src/lib/smtp.ts`, `src/lib/push-sender.ts` |
| core | anything else under `src/lib/core/**` |
| deploy | `liara.json`, `Dockerfile`, `Caddyfile`, `docker-compose.yml`, `docker-compose.staging.yml`, `deploy.env.example`, `src/proxy.ts`, `.github/workflows/**`, `docs/liara-deployment.md` |

A risky PR without the `needs-review` label gets it now (`gh pr edit <n> --add-label needs-review`). Test files next to those paths (`*.test.ts`) do not make a PR risky on their own.

A PR **needs an owner go** when it matches migrations, auth or mail budget, when it changes production configuration (`liara.json`, `Caddyfile`, `deploy.env.example`, `docs/liara-deployment.md`), **or** when it is an external-integration change (below). The rest of the deploy row (`Dockerfile`, `docker-compose.yml`, `docker-compose.staging.yml`, `src/proxy.ts`, `.github/workflows/**`) is cross-reviewed but merges without a go. This paragraph is the source for the go rule: `GO_REQUIRED` in `scripts/board.mjs` encodes it and `board.test.mjs` fails when they differ; AGENTS.md and the docs point here. A go is a comment on the PR by the owner whose first word is `go` (any case); the board's `go` column counts them (`GO` in `scripts/board.mjs`).

### External-integration changes

A PR introduces an external integration when any of these is true. Run all four on every PR; they read only added lines.

```bash
# 1. a runtime dependency added to package.json "dependencies" (devDependencies do not count)
gh pr diff <n> | awk '/^diff --git a\/package.json /{f=1;next} /^diff --git/{f=0} f' | awk '/"dependencies"/{d=1} /"devDependencies"/{d=0} d && /^\+ +"[^"]+": "/'
# 2. a new environment variable: names read in added lines, compared with what main already reads
gh pr diff <n> | grep -E '^\+[^+]' | grep -oE 'process\.env\.[A-Z_0-9]+|NEXT_PUBLIC_[A-Z_0-9]+' | sort -u
git grep -ohE 'process\.env\.[A-Z_0-9]+' origin/main -- src | sort -u
gh pr diff <n> --name-only | grep -E '^(src/lib/config\.ts|deploy\.env\.example|liara\.json|\.env\.staging\.example)$'
# 3. a new outbound hostname in application code (ignore *.test, *.example, *.invalid, localhost, baham-berim.ir)
gh pr diff <n> | awk '/^diff --git a\/src\//{f=1;next} /^diff --git/{f=0} f' | grep -E '^\+[^+]' | grep -oE 'https?://[A-Za-z0-9._-]+' | sort -u
# 4. any change to liara.json
gh pr diff <n> --name-only | grep -x 'liara.json'
```

A hit on 1, 3 or 4, or a variable in 2 that `origin/main` does not already read, makes the PR an external-integration change: it needs an owner go and is risky (label `needs-review` as above). Route it: `gh pr edit <n> --add-label needs-go --add-assignee AMohammadzadeh`, then one comment naming exactly what was introduced, for example: "Needs `go`: this PR adds the dependency `@sentry/nextjs`, reads the new variable `NEXT_PUBLIC_SENTRY_DSN`, and sends to `https://glitchtip.example.com`. Reply `go` to merge." Skip the comment if your previous one already names the same items.

## 3. Checklist

Merge only when every line holds.

1. Not a draft.
2. Body contains `Closes #<n>` and that issue is open (`gh issue view <n> --json state`). Exception: a PR authored by `app/dependabot` needs no issue. Body does not contain "not verified" (any case) unless it also references an open issue labelled `ready-for-human` that carries that criterion.
3. CI: both required checks `checks` and `e2e` concluded `SUCCESS` on the head commit.
   Documentation-only PRs run `scripts/check-docs.mjs` in `checks` and finish both required jobs with an explicit lightweight-path message; this terminal success is valid. Do not waive the checks based on changed paths or a pending/skipped workflow-level check.
4. `mergeable` is `MERGEABLE` and `mergeStateStatus` is `CLEAN` or `BEHIND`. If `BEHIND`, update it yourself: `gh pr update-branch <n>`, then wait for CI (re-run `gh pr checks <n>` until no checks are pending, or use the harness's PR-watch facility when available) and re-check line 3. When GitHub refuses the update because the PR touches `.github/workflows/` and the token lacks the `workflow` scope, do the same merge locally and push it (`git fetch origin <branch> && git worktree add "E:/Python Projects/bahamberim-pr<n>" <branch> && git -C "E:/Python Projects/bahamberim-pr<n>" merge --no-edit origin/main && git -C "E:/Python Projects/bahamberim-pr<n>" push`). If the push is refused for the same reason, route it as a question: `gh pr edit <n> --add-label needs-info --add-assignee AMohammadzadeh` and comment "I cannot update this branch: the account token lacks the `workflow` scope. Run once: `gh auth refresh -s workflow`, press Update branch on this PR, then remove the needs-info label." It then shows in the owner view like any other question. Being behind `main` is never a reason for `blocked`.
5. Not risky, **or** the PR carries the approval label of the agent that did not author it (`approved-by:codex` on a `claude/` branch, `approved-by:claude` on a `codex/` branch) and has no unresolved review threads. The label replaces `reviewDecision` because both agents push under the owner's account and GitHub refuses to approve one's own PR; the `review-pr` skill sets the label after a review. A `changes-requested` label fails this line even if an approval label is also present. Unresolved threads:
   ```bash
   gh api graphql -f query='query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){reviewThreads(first:100){nodes{isResolved}}}}}' -F o=AMohammadzadeh -F r=bahamberim -F n=<n> --jq '[.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved|not)] | length'
   ```
   Authorship is read from the branch prefix (`claude/` or `codex/`), not from the GitHub account, because both agents push under the owner's account.

   **Machine-user mode (future).** Once the owner has created a second GitHub account for Codex and enabled "Require review from Code Owners" with one approval in branch protection (`.github/CODEOWNERS` already lists the risky paths), real approvals become possible. Then this line reads `reviewDecision == "APPROVED"` by a login other than the PR author's instead of the label, the `approved-by:*` labels are retired, and `review-pr` uses `gh pr review --approve` / `--request-changes`. Switch only when the owner says so; see `docs/agents/owner-checklist.md`.
6. Does not need an owner go, **or** a go comment exists. When it does, `gh pr edit <n> --remove-label needs-go`.

## 3b. Dependabot PRs

Author `app/dependabot`, branch prefix `dependabot/`. They are not risky by path unless they touch a §2 path other than `package.json`/`package-lock.json`. Rules:

- A grouped minor/patch bump (title starts with "Bump the npm-minor-and-patch group" or "github-actions") or a single GitHub Actions bump: merge when lines 1, 3 and 4 hold. Line 2 is waived. Behind `main` is handled as in line 4.
- Conflicts or red CI on a dependabot PR are not the owner's: the board routes them to `fix-pr`, which merges `main` into the dependabot branch and pushes (Dependabot then leaves the branch alone, which is fine). Do not label them `blocked`.
- A single-package major bump (version's first number changes): do not merge. Create one issue "Upgrade <package> to <major>" labelled `needs-triage`, `agent:codex`, link the PR, and comment on the PR that the issue owns it. If the PR's CI is red, close it with `gh pr close <n> --comment "Tracked in #<issue>."`; the upgrade lands through that issue's own branch. If closing is refused by your harness, label it `blocked` with that comment as the last one (the board reads "Tracked in" and shows the owner the close command).
- Do not write `@dependabot` commands in comments; they would be issued under the owner's account.

## 4. Act

- **Pass**: `gh pr merge <n> --merge`. Then `node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME --refresh`: it fast-forwards the root `main` with a retry and removes the merged PR's worktree.
- **Fail**: one comment on the PR, written for whoever has to act, in two sentences: what is stuck, and what they do next with the command or click spelled out. The checklist line numbers may follow in parentheses for the agent; they are never the sentence. Not: "Checklist failure (2): the body lacks a qualifying ready-for-human issue carrying the unverified criterion." But: "The body still says the job was not verified on GitHub, which the checklist reads as an unmet criterion. Replace that paragraph with the result of run <id>, or link the owner issue that tracks the remaining check (line 2)." Then a label:
  - lines 1 to 3 fail, or line 4 for conflicts: label `blocked`, and the implementer agent's label (`agent:claude` or `agent:codex` from the branch prefix) so it shows up in that agent's board as `fix-pr`.
  - line 5 fails: label `needs-review` (already added in step 2) and the *other* agent's label.
  - line 6 fails: label `needs-go` and assign the owner. The comment names the exact decision and the recommendation: "This PR changes <area> and waits for your go. Read "Risks / blast radius", then comment `go`. Recommended: go, <other> reviewed it and found nothing blocking." (for an external integration: the service, env var and dependency, as in step 2).
- Never: squash, rebase, force-push, edit the PR body, resolve someone else's review thread, or merge your own risky PR without the other agent's approval.

Do not comment twice for the same reason. If your previous merge-pass comment is the latest comment on the PR and nothing changed, skip silently.

## 5. Report

End with one table and nothing after it:

| PR | Result | Why |
| --- | --- | --- |
| #50 | merged | plain, green |
| #47 | waiting on owner | changes the mail budget: read its risks, then comment `go` on the PR; recommended: go, Codex found nothing blocking |
| #53 | waiting on owner | adds GlitchTip (`NEXT_PUBLIC_SENTRY_DSN`): comment `go` on the PR to accept the new service |
| #48 | waiting on codex | review round 1 |
| #73 | waiting on claude | conflicts with main; fix-pr merges main into the dependabot branch |

"Waiting on owner" rows are the only ones the owner must act on, and each says what to do in the row. A `go` is given by commenting `go` on the PR; the next tick merges it.

When run from `/next`, the table is followed by the tick summary (next §6):

```
Did: merge pass, merged #73 and #74
Result: 2 merged, 1 waiting on codex (#54, review round 3), 1 waiting on owner (#141)
You: PR #141 (Phone notifications for real) changes the mail budget and waits for your go. Read "Risks / blast radius" on <url>, then comment the single word go on the PR.
```
