# Control plane

This folder lets the owner talk to two standing role threads in T3 Code, a **product** role (Claude) and a **technical** role (Codex), instead of routing every ticket by hand. A role classifies each owner message, answers questions, records direction as labels, writes issues for work, and dispatches explicit instructions to top-level T3 worker threads. The rules, what the trial relaxes and how it is measured are in `docs/adr/0006-control-plane-experiment.md` (the ADR).

Roles and modes are data:

| File | Holds |
| --- | --- |
| `roles/<name>.md` | one role's charter: frontmatter (`name`, `default_model`, `areas`, `may`, `agent_label`) and what the role owns, in prose |
| `modes.yml` | each mode's effect on pulling, merging, deploying and the digest cadence |
| `routing.yml` | each `area:*` label's owning role, implementing agent and reviewing model |

The behaviour is one skill, [`.agents/skills/role/SKILL.md`](../.agents/skills/role/SKILL.md). Start a role by typing `/role product` or `/role technical` in a fresh T3 thread on the charter's `default_model`. `scripts/board.mjs` reads `modes.yml` and `routing.yml` (#210).

The active mode is the `mode:<name>` label on the pinned issue "Roadmap and working agreement" (#44); no label means `normal`. Anything unclear (two mode labels, an unknown mode, a missing or unreadable file here, a mode label without this folder) stops every restricted action; it never falls back to `normal`.

## Add a role

1. Write `roles/<name>.md` with the same frontmatter; `may` is a subset of `answer`, `open-issue`, `set-mode`, `set-priority`, `dispatch`, `review`, `merge-pass`, `deploy`.
2. Give it areas in `routing.yml` (`owner_role: <name>`).
3. Open one T3 thread on its model and type `/role <name>`.

A third provider also needs the board's hardcoded `claude`/`codex` names generalized first (ADR §12).

## Add a mode

Add one top-level entry to `modes.yml` with all six keys, then the matching `mode:<name>` label on GitHub. The ADR must say when the mode is entered and left and how it ranks against the others before anyone uses it.

## Shut it down

Follow the shutdown procedure in ADR §10. Deleting this folder alone is not a shutdown: a `mode:*` label left behind makes the board and the roles fail closed.
