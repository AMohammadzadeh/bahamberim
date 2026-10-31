---
name: merge-pass
description: Merge every open BahamBerim PR that passes the checklist, label and comment on the ones that do not, and report a table. Run when the owner asks for a merge pass; either agent may run it.
disable-model-invocation: true
---

# Merge pass

You are merging by checklist, not by judgment. If a PR fails any item, you do not merge it, you do not fix it, and you do not argue with it in the comment. You record what is missing and move on. The owner reads only your final table.

Repository: `AMohammadzadeh/bahamberim`. Owner login: `AMohammadzadeh`. Merge method: merge commit (`gh pr merge --merge`); the repo deletes the branch itself.

## 1. Collect

```bash
gh pr list --state open --json number,title,isDraft,author,headRefName,body,labels,reviewDecision,mergeable,mergeStateStatus,files,statusCheckRollup \
  --jq 'sort_by(.number)'
```

Walk the PRs in ascending number. After each merge `main` moves, so re-fetch `mergeable` for the next PR before deciding (`gh pr view <n> --json mergeable,mergeStateStatus`). GitHub reports `UNKNOWN` for a few seconds after `main` moves; re-fetch until it is not `UNKNOWN`, up to five times with a short pause.

## 2. Classify the diff

A PR is **risky** when any changed path matches:

| Area | Paths |
| --- | --- |
| migrations | `drizzle/**`, `drizzle.config.ts`, `src/lib/db/schema.ts` |
| auth | `src/lib/core/auth.ts`, `src/lib/core/credentials.ts`, `src/lib/core/throttle.ts`, `src/lib/session.ts`, `src/app/actions/auth.ts`, `src/app/actions/password-auth.ts` |
| mail budget | `src/lib/smtp.ts`, `src/lib/push-sender.ts` |
| core | anything else under `src/lib/core/**` |
| deploy | `liara.json`, `Dockerfile`, `Caddyfile`, `docker-compose.yml`, `deploy.env.example`, `src/proxy.ts`, `.github/workflows/**`, `docs/liara-deployment.md` |

A risky PR without the `needs-review` label gets it now (`gh pr edit <n> --add-label needs-review`). Test files next to those paths (`*.test.ts`) do not make a PR risky on their own.

A PR **needs an owner go** when it matches migrations, auth, mail budget, or deploy. A go is a comment on the PR by the owner whose first word is `go` (any case). Check with:

```bash
gh api repos/AMohammadzadeh/bahamberim/issues/<n>/comments --jq '[.[] | select(.user.login=="AMohammadzadeh") | .body | ascii_downcase | select(startswith("go"))] | length'
```

## 3. Checklist

Merge only when every line holds.

1. Not a draft.
2. Body contains `Closes #<n>` and that issue is open (`gh issue view <n> --json state`).
3. CI: both required checks `checks` and `e2e` concluded `SUCCESS` on the head commit.
4. `mergeable` is `MERGEABLE` and `mergeStateStatus` is `CLEAN` or `BEHIND`. If `BEHIND`, run `gh pr update-branch <n>`, then wait for CI (`gh pr checks <n> --watch`) and re-check line 3.
5. Not risky, **or** `reviewDecision` is `APPROVED` by the agent that did not author the PR, with no unresolved review threads:
   ```bash
   gh api graphql -f query='query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){reviewThreads(first:100){nodes{isResolved}}}}}' -F o=AMohammadzadeh -F r=bahamberim -F n=<n> --jq '[.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved|not)] | length'
   ```
   Authorship is read from the branch prefix (`claude/` or `codex/`), not from the GitHub account, because both agents push under the owner's account.
6. Does not need an owner go, **or** a go comment exists.

## 4. Act

- **Pass**: `gh pr merge <n> --merge`. Then in the root checkout `git -C "E:/Python Projects/BahamBerim" pull --ff-only`.
- **Fail**: one comment on the PR listing the failed lines by number and what would satisfy each, nothing else. Then a label:
  - lines 1 to 4 fail: label `blocked`, and the implementer agent's label (`agent:claude` or `agent:codex` from the branch prefix) so it shows up in that agent's pull query.
  - line 5 fails: label `needs-review` (already added in step 2) and the *other* agent's label.
  - line 6 fails: label `needs-info` and assign the owner. The comment names the exact decision: "Needs `go` from the owner: this PR changes <area>."
- Never: squash, rebase, force-push, edit the PR body, resolve someone else's review thread, or merge your own risky PR without the other agent's approval.

Do not comment twice for the same reason. If your previous merge-pass comment is the latest comment on the PR and nothing changed, skip silently.

## 5. Report

End with one table and nothing after it:

| PR | Result | Why |
| --- | --- | --- |
| #50 | merged | plain, green |
| #47 | waiting on owner | needs `go`: mail budget |
| #48 | waiting on codex | needs-review, no approval yet |

"Waiting on owner" rows are the only ones the owner must act on. A `go` is given by commenting `go` on the PR and running the pass again.
