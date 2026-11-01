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

`tickets in progress a/b` counts the slots I hold. A ticket whose PR is finished and waiting on the other agent, the owner or the merge pass is marked `free slot` and does not count. If `a` equals `b`, stop with `status: NOTHING_TO_DO` and name the tickets holding the slots. Otherwise the ticket is the first in `queue:`.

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

```bash
git worktree add "E:/Python Projects/bahamberim-<n>" -b ME/<n>-<slug> origin/main
```

Run `/implement` on the ticket (with `/tdd` at the agreed seam), then self `/code-review` against `origin/main` with `CODING_STANDARDS.md` as the standards source, then `verify-bahamberim`. Commit with `Co-Authored-By` per the harness, push.

## 4. Open the PR

Body from `.github/pull_request_template.md`, first line `Closes #<n>`, "How verified" holding the real commands and results. Then label by the diff (the risky table is in `.agents/skills/merge-pass/SKILL.md` §2):

- risky path: `gh pr edit <pr> --add-label needs-review`
- migrations, auth, mail budget, deploy, or an external-integration change (new runtime dependency, env var, outbound hostname, `liara.json`): also `--add-label needs-go --add-assignee AMohammadzadeh` and one comment naming exactly what was introduced and what `go` would authorise.

Done when `node scripts/board.mjs --me ME --pr <pr>` shows the PR with `next` of `review-pr`, `merge-pass`, `wait` or `owner`, never `fix-pr`.

## Summary

```
status: DID_WORK
step: pull-ticket #<n>
did: PR #<pr> opened, <labels>; verify: <one line>; NOT verified: <what, if anything>
owner: <needs-go reason or owner ticket, or "nothing">
```
