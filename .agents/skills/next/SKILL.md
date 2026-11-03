---
name: next
description: Run one tick of the BahamBerim loop. Reads the board, does the first step that applies (fix-pr, review-pr, merge-pass, pull-ticket), stops. Run when the owner types /next in Claude Code or Codex, or from a loop; `/next queue` keeps PRs moving without pulling a ticket.
disable-model-invocation: true
---

# /next

One tick: read the board, do the one step it names, print the summary, stop. The next tick starts with a fresh board. The owner never names a PR here; to work a specific PR they run the step skill directly (`/fix-pr 54`, `/review-pr 85`, `/merge-pass`, `/pull-ticket`).

Repository: `AMohammadzadeh/bahamberim`. Owner login: `AMohammadzadeh`.

## 1. Who am I

Both agents push under the owner's account, so identity comes from the branch prefix and approval is a label. `ME` is `claude` in Claude Code and `codex` in Codex; every loop skill takes it as `--me ME`.

## 2. Fresh view

```bash
git -C "E:/Python Projects/BahamBerim" pull -q --ff-only && git fetch -q --prune origin && git worktree prune
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME
```

The board's `next:` line is the decision. Its `waiting on owner:` line is the summary's `owner:` line; `node scripts/board.mjs --owner` prints the same items with the action spelled out.

## 3. Do the one step

| `next:` says | Do | Skill |
| --- | --- | --- |
| `paused` | nothing; an open issue carries the `paused` label | |
| `fix-pr #n` | fix my PR `n` | `.agents/skills/fix-pr/SKILL.md` |
| `review-pr #n` | review their PR `n` | `.agents/skills/review-pr/SKILL.md` |
| `merge-pass` | merge what passes, label what does not | `.agents/skills/merge-pass/SKILL.md` |
| `pull-ticket #n` | claim ticket `n` and implement it | `.agents/skills/pull-ticket/SKILL.md` |
| `nothing` | nothing | |

`/next queue` treats `pull-ticket` as `nothing`.

Read the skill file and follow it to its end. One step per tick: when it finishes, stop, even if the board would now name another step. Nothing in a tick waits for the owner; what needs a `go`, an answer or a decision is labelled and left.

Only these may stop at the owner: a `go` (areas in merge-pass §2), a question (`needs-info`), a close the agent was not allowed to make (`superseded`), and `paused`. A branch that is behind `main`, a dependabot PR with conflicts, a third review round, an unknown branch prefix, a stale PR body, a missing `Closes`: these are agent steps, and the step skills say how. If you are about to hand the owner anything else, you are in §4.

## 4. Writing to the owner

Every sentence addressed to the owner, in a PR comment, an issue or the summary's `owner:` line, follows the board's `--owner` format: one sentence on what is stuck, one on what to do with the click or command spelled out, and the recommended answer when it is a choice. No label names, no checklist line numbers, no "see the comment above". If you cannot write those two sentences, it is not an owner item: handle it or open an `area:loop` issue (§5).

## 5. Unnamed states

The board classifies every open PR. If you are about to act on a PR or ticket in a way no step skill describes, or to hand the owner something §3 does not list, open an issue instead, labelled `area:loop` and `agent:ME`, titled "loop: <the state in five words>", with the board line for that PR and the move you think is right. Then report it in the summary. The loop improves by naming states.

## 6. Summary

Exactly four lines, then nothing:

```
status: DID_WORK | NOTHING_TO_DO | WAITING_ON_OWNER | PAUSED
step: fix-pr #n | review-pr #n | merge-pass | pull-ticket #n | nothing
did: <one line: what changed, or the merge-pass table above>
owner: <the board's "waiting on owner" sentences (§4 format), or "nothing">
```

`WAITING_ON_OWNER` when the step was `nothing` and the owner line is not "nothing"; `NOTHING_TO_DO` when both are empty. A loop runner reads the first line.
