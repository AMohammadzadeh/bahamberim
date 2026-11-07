# Control plane

This folder lets the owner talk to two standing role threads in T3 Code, a **product** role (Claude) and a **technical** role (Codex), instead of routing every ticket by hand. A role classifies each owner message, answers questions, records direction as labels, writes issues for work, and dispatches explicit instructions to top-level T3 worker threads. The rules, what the trial relaxes and how it is measured are in `docs/adr/0006-control-plane-experiment.md` (the ADR).

Roles and modes are data:

| File | Holds |
| --- | --- |
| `roles/<name>.md` | one role's charter, Markdown: YAML frontmatter (`name`, `default_model`, `areas`, `may`, `agent_label`; lists allowed) and what the role owns, in prose |
| `modes.yml` | each mode's effect on pulling, merging, deploying and the digest cadence |
| `routing.yml` | each `area:*` label's owning role, agent/provider, and exact `worker_model` and `reviewer_model` (with `review_model` retaining the review provider) |

Only `modes.yml` and `routing.yml` follow the two-level scalar format their headers describe, because `scripts/board.mjs` parses them; the charters are ordinary Markdown.

`agent_label` in `routing.yml` is a default: the dispatcher may override it by task type (skill and doc text to Claude, scripts to Codex) and says so in the issue.

The behaviour is one skill, [`.agents/skills/role/SKILL.md`](../.agents/skills/role/SKILL.md). Start a role by typing `/role product` or `/role technical` in a fresh T3 thread on the charter's `default_model`. `scripts/board.mjs` reads `modes.yml` and `routing.yml` (#210).

## Worker models

Workers use `gpt-6.1-sol` (OpenAI) or `claude-opus-5-5` (Claude). Infrastructure (ops, deploy, scripts, mail, auth plumbing, maps SDK, CI) goes to OpenAI; anything users see (UI, copy, screens, design, user-facing flows) goes to Claude Opus. For everything else, the role picks the cheaper model or the one already warm. These task-type overrides apply regardless of area label and are recorded in the issue; reviews use the other provider's worker-class model. Change the area defaults by editing the `worker_model` and `reviewer_model` columns in `routing.yml`. A role-class model is any model equal to a charter's `default_model`; a worker uses one only when the owner's message names it or calls the ticket especially important or hard. Otherwise the role proposes escalation in its answer and waits for the owner's word; the worker brief states the reason.

## Labels

- `mode:normal` and `mode:freeze` live on the pinned issue "Roadmap and working agreement" (#44), exactly one at a time. The owner sets them, or a role whose charter's `may` holds `set-mode`, on the owner's word.
- `priority:now` goes on a ticket to start it first. Only the owner or a role sets it.
- Fail closed: while this folder exists, no `mode:*` label on #44 or more than one stops every restricted action (pull, merge, deploy, and every write a role makes), and so do an unknown mode, a missing or unreadable file here, or a `mode:*` label left behind without this folder. It never falls back to `normal`.

The labels do not exist on GitHub yet. When the ADR merges, the owner or the merge pass creates them and sets the starting mode:

```bash
gh label create mode:normal
gh label create mode:freeze
gh label create priority:now
gh issue edit 44 --add-label mode:normal
```

## Add a role

1. Write `roles/<name>.md` with the same frontmatter; `may` is a subset of `answer`, `open-issue`, `set-mode`, `set-priority`, `dispatch`, `review`, `merge-pass`, `deploy`.
2. Give it areas in `routing.yml` (`owner_role: <name>`).
3. Open one T3 thread on its model and type `/role <name>`.

A third provider also needs the board's hardcoded `claude`/`codex` names generalized first (ADR §12).

## Add a mode

Add one top-level entry to `modes.yml` with all six keys, then the matching `mode:<name>` label on GitHub. The ADR must say when the mode is entered and left and how it ranks against the others before anyone uses it.

## Shut it down

Follow the shutdown procedure in ADR §10. Deleting this folder alone is not a shutdown: a `mode:*` label left behind makes the board and the roles fail closed.
