# Triage Labels

The skills speak in terms of five canonical triage roles. This file maps those roles to the actual label strings used in this repo's issue tracker.

| Label in mattpocock/skills | Label in our tracker | Meaning                                  |
| -------------------------- | -------------------- | ---------------------------------------- |
| `needs-triage`             | `needs-triage`       | Maintainer needs to evaluate this issue  |
| `needs-info`               | `needs-info`         | Waiting on reporter for more information |
| `ready-for-agent`          | `ready-for-agent`    | Fully specified, ready for an AFK agent  |
| `ready-for-human`          | `ready-for-human`    | Requires human implementation            |
| `wontfix`                  | `wontfix`            | Will not be actioned                     |

When a skill mentions a role (e.g. "apply the AFK-ready triage label"), use the corresponding label string from this table.

Edit the "Label in our tracker" column to match whatever vocabulary you actually use.

## Labels beyond the five roles

| Label | Meaning |
| --- | --- |
| `agent:claude`, `agent:codex` | Which agent owns the issue. One owner at a time. Change the label when handing over. |
| `area:auth`, `area:maps`, `area:mail`, `area:ops`, `area:design`, `area:copy`, `area:product`, `area:privacy` | Part of the product. One or two per issue. |
| `area:loop` | The agent loop itself: `next`, `fix-pr`, `review-pr`, `merge-pass`, `pull-ticket`, `scripts/board.mjs`. |
| `defect` | A verified bug or production defect, as opposed to new work. |
| `phase:0-harden`, `phase:1-growth`, `phase:2-retention`, `phase:3-factory` | Roadmap phase (see the pinned roadmap issue). |
| `blocked`, `needs-review`, `changes-requested`, `approved-by:claude`, `approved-by:codex`, `needs-go` | PR routing, set by the loop skills; the state table in `docs/agents/issue-tracker.md` reads them. |
| `paused` | On any open issue: every `/next` tick exits at once. Remove to resume. |

Priority is the issue number order inside a phase; lower number, higher priority. Do not add priority labels.

One exception during the control-plane trial ([ADR 0006](../adr/0006-control-plane-experiment.md)): `priority:now`, set or removed only by the owner or a role thread, puts an issue ahead of number order in its agent's queue.

## Owner-only prerequisites are their own ticket

Some work needs something only the owner can provide: a new hosted service, an account or API key, a paid plan, a production setting, a legal or product decision. That part is never left as a sentence inside a brief or a PR body. At triage:

1. Create a separate issue for it, labelled `ready-for-human` and `needs-info`, assigned to the owner, with the options and their costs spelled out and one question to answer.
2. Record it as a native blocker of the code ticket (the `dependencies/blocked_by` API call in `docs/agents/issue-tracker.md`, "Blocking") when the whole ticket depends on it. If only the last criterion depends on it, move that criterion into the owner ticket's "Done when" list instead, so the code ticket can close on merge.
3. The code ticket stays `ready-for-agent` and says in one line which owner ticket it depends on.

The test: if the owner ticket did not exist, would the agent have to write "not verified", "needs the owner's go-ahead" or "does not exist yet" somewhere? Then it must exist. #72 and #82 are the pattern.
