---
name: next
description: Do the next thing the BahamBerim loop needs, in this order: fix my PRs under review, review the other agent's PRs, run the merge pass, pull my next ticket. Takes an optional role (implement, review, merge, queue, all). Run when the owner types /next in Claude Code or Codex, or from a loop (Claude Code `/loop`); one tick does one step and stops.
disable-model-invocation: true
---

# /next

The owner never names a PR or a ticket. You find the first step below that applies, do only that step, and stop with the summary. Running `/next` again does the next step.

Repository: `AMohammadzadeh/bahamberim`. Owner login: `AMohammadzadeh`.

## Argument: role

`/next <role>` limits which steps this tick may do. No argument means `all`.

| Role | Steps allowed | Use |
| --- | --- | --- |
| `implement` | 1 (fix mine), 4 (pull) | an implementer window |
| `review` | 2 (review theirs) | a reviewer window |
| `merge` | 3 (merge pass) | a merge window |
| `queue` | 1, 2, 3 | keep the PRs moving without starting new work |
| `all` | 1, 2, 3, 4 | one window doing everything |

A step outside the role is skipped as if it did not apply. Every tick ends with the summary; the `status` line tells a runner whether to call again.

## Before step 1: pause switch and tick rules

1. **Pause.** If the roadmap issue carries the `paused` label, stop at once with `status: PAUSED`:
   ```bash
   gh issue view 44 --json labels --jq '[.labels[].name]|index("paused")!=null'
   ```
2. **One step per tick.** Never chain steps inside one tick. A loop calls `/next` again for the next tick. Prefer a loop that starts a fresh process per tick so context does not accumulate; inside one session, `/loop` is acceptable for the cheap roles (`queue`, `merge`, `review`).
3. **Fresh view.** `git -C "E:/Python Projects/BahamBerim" pull --ff-only` and `git fetch --prune origin` first; `git worktree prune` removes worktrees whose branch is gone.
4. **No owner work.** Anything that needs a `go`, an answer or a decision is labelled and left; it is never waited for inside a tick.

## Who am I

Both agents push under the owner's account, so GitHub cannot tell them apart and refuses `gh pr review --approve` on every PR. Identity comes from the branch prefix; approval is a label.

| | Claude Code | Codex |
| --- | --- | --- |
| my prefix (`MINE`) | `claude/` | `codex/` |
| their prefix (`THEIRS`) | `codex/` | `claude/` |
| my ticket label | `agent:claude` | `agent:codex` |
| my approval label (`MY_APPROVAL`) | `approved-by:claude` | `approved-by:codex` |
| their approval label | `approved-by:codex` | `approved-by:claude` |

Set these four values before step 1 and use them everywhere below.

## Step 1: fix mine

Open PRs with my prefix that carry `changes-requested`, or have unresolved review threads:

```bash
gh pr list --state open --json number,headRefName,labels \
  --jq '[.[] | select(.headRefName|startswith("MINE")) | {n:.number, cr:([.labels[].name]|index("changes-requested")!=null)}]'
gh api graphql -f query='query($o:String!,$r:String!,$n:Int!){repository(owner:$o,name:$r){pullRequest(number:$n){reviewThreads(first:100){nodes{isResolved id comments(first:1){nodes{databaseId path body author{login}}}}}}}}' \
  -F o=AMohammadzadeh -F r=bahamberim -F n=<n> --jq '[.data.repository.pullRequest.reviewThreads.nodes[] | select(.isResolved|not)]'
```

Skip threads whose last comment is already mine and says `fixed in`. If nothing is left, go to step 2.

For the lowest-numbered such PR:

1. `cd` into its worktree (`git worktree list`); create one from the branch if missing.
2. Read every unresolved thread. Fix the code, or explain in the thread why not (one disagreement is allowed; the second round goes to the owner, see step 2).
3. Run `verify-bahamberim`, commit, push.
4. Reply on each thread with the first comment's `databaseId`:
   ```bash
   gh api --method POST repos/AMohammadzadeh/bahamberim/pulls/<n>/comments/<databaseId>/replies -f body="fixed in <sha>"
   ```
   Do not resolve the thread; the reviewer does that.
5. `gh pr edit <n> --remove-label changes-requested --add-label needs-review`.

Stop. Summary.

## Step 2: review theirs

Open PRs with their prefix, labelled `needs-review`, without my approval label:

```bash
gh pr list --state open --label needs-review --json number,headRefName,labels \
  --jq '[.[] | select(.headRefName|startswith("THEIRS")) | select([.labels[].name]|index("MY_APPROVAL")|not) | .number]'
```

If empty, go to step 3. Take the lowest number.

1. Count the rounds so far. A round is one review of mine whose body starts with `[review round`:
   ```bash
   gh api repos/AMohammadzadeh/bahamberim/pulls/<n>/reviews --jq '[.[] | select(.body|startswith("[review round"))] | length'
   ```
   If the count is already 2, this is the third round: do not review. Instead `gh pr edit <n> --add-label needs-info --remove-label needs-review`, `gh pr edit <n> --add-assignee AMohammadzadeh`, and comment the open disagreement in two or three sentences, both positions, no new arguments. Stop. Summary.
2. Fetch the branch and run `/code-review` against `origin/main`. When the diff touches a risky path (table in `.agents/skills/merge-pass/SKILL.md` §2), also run `/interrogate` or `/blast-radius` if anything in it worries you. On a second round, re-check only the threads the implementer marked `fixed in`.
3. Write the findings as one review with one comment thread per finding. `gh pr review --approve` fails on this account, so create the review with the API, event `COMMENT`, body `[review round <k>] <one line verdict>`:
   ```bash
   cat > /tmp/review.json <<'JSON'
   {"event":"COMMENT","body":"[review round 1] No blocking findings.",
    "comments":[{"path":"src/lib/x.ts","line":42,"side":"RIGHT","body":"blocking: ..."}]}
   JSON
   gh api --method POST repos/AMohammadzadeh/bahamberim/pulls/<n>/reviews --input /tmp/review.json
   ```
   Start a blocking finding's body with `blocking:`; everything else is a suggestion. Resolve the threads from the previous round that are now fixed (`resolveReviewThread` mutation with the thread `id` from the GraphQL query in step 1).
4. Label the result:
   - no blocking findings: `gh pr edit <n> --add-label MY_APPROVAL --remove-label needs-review`
   - blocking findings: `gh pr edit <n> --add-label changes-requested --remove-label needs-review`

Stop. Summary.

## Step 3: merge pass

Something may be mergeable: any open PR that is not a draft and not labelled `needs-review`, `changes-requested`, `needs-go`, `needs-info` or `blocked`, or one labelled `needs-go` that now has an owner `go` comment (the count query is in the merge-pass skill §2).

```bash
gh pr list --state open --json number,isDraft,labels \
  --jq '[.[] | select(.isDraft|not) | select(([.labels[].name | select(IN("needs-review","changes-requested","needs-go","needs-info","blocked"))] | length) == 0) | .number]'
```

If that list is empty and no `needs-go` PR has a `go`, go to step 4. Otherwise invoke the `merge-pass` skill (`.agents/skills/merge-pass/SKILL.md`) and let it produce its table.

Stop. Summary (the merge-pass table counts as the summary).

## Step 4: pull

Count my tickets in progress: open issues with my ticket label, assigned, with a `Taking this:` comment, not labelled `blocked` or `needs-info`.

```bash
gh issue list --state open --assignee @me --label "<my ticket label>" --json number,labels,comments \
  --jq '[.[] | select([.labels[].name] | (index("blocked") or index("needs-info")) | not) | select([.comments[].body|select(startswith("Taking this"))]|length>0) | .number]'
```

Two or more: stop and say so. Otherwise run the pull query in `docs/agents/issue-tracker.md` ("Picking your next ticket"), confirm `blocked_by` is 0, claim the top ticket (assignee plus `Taking this: <branch>` comment), then re-read it once: if a `Taking this` comment from the other agent is older than yours, remove yourself, delete your comment, and take the next ticket instead. Create the worktree and branch, and run `/implement` on it per AGENTS.md: self `/code-review`, `verify-bahamberim`, PR from `.github/pull_request_template.md` with `Closes #<n>`. Then label the PR:

- risky path (merge-pass §2 table): `--add-label needs-review`
- migrations, auth, mail budget, deploy, or an external-integration change (merge-pass §2): also `--add-label needs-go`, assign the owner, and name in a comment exactly what was introduced.

Stop. Summary.

## Summary format

Exactly four lines, then nothing:

```
status: <DID_WORK | NOTHING_TO_DO | WAITING_ON_OWNER | PAUSED>
step: <1 fix mine | 2 review theirs | 3 merge pass | 4 pull | none>
did: <PR or issue number and what happened, or the merge-pass table above>
owner: <what, if anything, only the owner can do now; otherwise "nothing">
```

`status` is read by the runner, so the first line must be exactly one of the four words:

- `DID_WORK`: a step ran. The runner calls again at once.
- `NOTHING_TO_DO`: no step applies for this role and nothing is waiting on the owner. The runner waits an interval and tries again.
- `WAITING_ON_OWNER`: no step applies for this role and at least one PR or issue needs the owner (`needs-go` without `go`, `needs-info`, `ready-for-human`). Name them on the `owner` line. The runner stops; the owner acts, then restarts it.
- `PAUSED`: the `paused` label is on the roadmap issue. The runner stops.
