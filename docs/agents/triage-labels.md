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
| `defect` | A verified bug or production defect, as opposed to new work. |
| `phase:0-harden`, `phase:1-growth`, `phase:2-retention`, `phase:3-factory` | Roadmap phase (see the pinned roadmap issue). |

Priority is the issue number order inside a phase; lower number, higher priority. Do not add priority labels.
