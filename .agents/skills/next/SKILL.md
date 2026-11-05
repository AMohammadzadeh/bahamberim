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
node "E:/Python Projects/BahamBerim/scripts/board.mjs" --me ME --refresh
```

`--refresh` fetches with a retry (both agents fetch the same root, sometimes in the same second), prunes and removes the worktrees of merged PRs, fast-forwards the root `main`, then prints the board. Nothing else in a tick runs `git pull` in the root.

The board's `next:` line is the decision, with its reason in parentheses. Its `waiting on owner:` lines become the summary's `You:` line; `node scripts/board.mjs --owner` prints the same items with the action spelled out, plus what a deploy would ship.

## 3. Do the one step

| `next:` says | Do | Skill |
| --- | --- | --- |
| `paused` | nothing; an open issue carries the `paused` label | |
| `fix-pr #n` | fix my PR `n` | `.agents/skills/fix-pr/SKILL.md` |
| `review-pr #n` | review their PR `n` | `.agents/skills/review-pr/SKILL.md` |
| `merge-pass` | merge what passes, label what does not | `.agents/skills/merge-pass/SKILL.md` |
| `pull-ticket #n` | claim ticket `n` and implement it | `.agents/skills/pull-ticket/SKILL.md` |
| `nothing` | nothing; the reason says why: queue closed by a PR of mine idle on the owner, both slots in use, or an empty queue | |

`/next queue` treats `pull-ticket` as `nothing`.

Read the skill file and follow it to its end. One step per tick: when it finishes, stop, even if the board would now name another step. Nothing in a tick waits for the owner; what needs a `go`, an answer or a decision is labelled and left.

Only these may stop at the owner: a `go` (areas in merge-pass §2), a question (`needs-info`), a close the agent was not allowed to make (`superseded`), and `paused`. A branch that is behind `main`, a dependabot PR with conflicts, a third review round, an unknown branch prefix, a stale PR body, a missing `Closes`: these are agent steps, and the step skills say how. If you are about to hand the owner anything else, you are in §4.

## 4. Writing to the owner

Every sentence addressed to the owner, in a PR comment, an issue or the summary's `You:` line, follows the board's `--owner` format: one sentence on what is stuck, one on what to do with the click or command spelled out, and the recommended answer when it is a choice. No label names, no checklist line numbers, no "see the comment above". If you cannot write those two sentences, it is not an owner item: handle it or open an `area:loop` issue (§5).

## 5. Unnamed states

The board classifies every open PR. If you are about to act on a PR or ticket in a way no step skill describes, or to hand the owner something §3 does not list, open an issue instead, labelled `area:loop` and `agent:ME`, titled "loop: <the state in five words>", with the board line for that PR and the move you think is right. Then report it in the summary. The loop improves by naming states.

## 6. Summary

Three short lines a person reads in passing, then nothing:

```
<Did | Nothing to do | Waiting on you | Paused>: <the step in words, e.g. "fixed PR #125", "reviewed PR #141, round 2", "merged #73 and #74", "started ticket #25", or the board's reason>
Result: <one sentence: what changed, with the sha or counts that prove it; what is NOT verified, if anything>
You: <each owner item on its own line in the §4 format, or "nothing">
```

The first word is the status (`Did`, `Nothing to do`, `Waiting on you`, `Paused`): `Waiting on you` when the step was `nothing` and the `You:` line is not "nothing"; `Nothing to do` when both are empty. A loop runner reads that first word. Example:

```
Did: fixed PR #125
Result: resolved the ci.yml and package.json conflicts, pushed d49ab65; 330 unit and 59 script tests pass; CI running.
You: nothing
```
