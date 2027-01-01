<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Interface editions

Keep [Current](DESIGN.md) working. For the account trial, use the [v1 system](docs/design-v1/system.md), [guardrails](docs/design-v1/guardrails.md) and [rollout boundaries](docs/adr/0013-design-trial.md). Preserve the same underlying actions in both editions.

## UX writing

When writing or reviewing Persian user-facing copy, follow [docs/ux-writing.md](docs/ux-writing.md) for voice, vocabulary, state-specific patterns, and product-truth checks.

## Browser QA

For exploratory browser testing, use [monkey-test](.agents/skills/monkey-test/SKILL.md); reusable accounts and private credential lookup are in [docs/qa-accounts.md](docs/qa-accounts.md).

## Deployment

Before preparing, reviewing, deploying, or rolling back a release, or changing production configuration, read [.agents/skills/liara-deploy/SKILL.md](.agents/skills/liara-deploy/SKILL.md). The dated live-state record is [docs/liara-deployment.md](docs/liara-deployment.md). `node scripts/board.mjs --deploy` tells the owner whether a deploy is worth doing and what it would ship.

## Agent skills

### Issue tracker

Work is tracked as GitHub issues on `AMohammadzadeh/bahamberim` (use `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) plus `agent:*`, `area:*`, `defect` and `phase:*`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root and ADRs in `docs/adr/`. See `docs/agents/domain.md`.

## Working agreement

One primary session manages the shared queue. Use /plan, /work, /review, /ship or /status. The full rules, the PR-state table and the review loop live in `docs/agents/issue-tracker.md`; this list is the index.

1. **Issue first, pulled not pushed.** No code change without an open GitHub issue; the board picks the ticket (`node scripts/board.mjs`), you claim it, at most two in progress.
2. **Never edit `main`.** One worktree per issue under `E:/Python Projects/bahamberim-<n>`, branch `work/<n>-<slug>` (keep existing branches) from `origin/main`, never from another PR's branch. The root checkout stays on `main`.
3. **PR with `Closes #<n>`,** from `.github/pull_request_template.md`; CI (`.github/workflows/ci.yml`) green.
4. **Review by risk; the merge pass merges.** Only `merge-pass` runs `gh pr merge`. Require independent review on the current head for auth, mail, migrations, `src/lib/core` and deploy paths (`.agents/skills/merge-pass/SKILL.md` §2, the one place they are written).
5. **Prove it before claiming it.** Run `verify-bahamberim` (`.agents/skills/verify-bahamberim/SKILL.md`) and paste commands and results in the PR.
6. **Deploy from `main` only,** by Codex, per `.agents/skills/liara-deploy/SKILL.md`; a deploy is an operation (no issue, no PR) recorded as a release `deploy-v<n>`. Migrations, auth, the mail budget, production configuration and a new external service wait for the owner's `go` on the PR.
7. **Decisions go in `docs/adr/`,** vocabulary in `GLOSSARY.md` (via `/domain-modeling`). Chat is not a record.
8. **Hand over in the issue,** not in a file: what is done, what is left, branch name, then release the claim when safe.

See [ADR 0008](docs/adr/0008-shared-queue.md) for the shared queue and fresh-session review. Legacy provider labels have no authority.

A change that talks to an external service (new dependency, env var or hostname) is tested on the Docker staging stack first: `docs/staging.md`. Scratch files go under `tmp/` (git- and lint-ignored).

Shared skills live in `.agents/skills/`. Codex reads that folder directly; Claude Code reads `.claude/skills/`, so on each machine create a junction once (`cmd /c mklink /J .claude\skills .agents\skills` on Windows, `ln -s ../.agents/skills .claude/skills` elsewhere); it is git-ignored. Pipeline for a ticket: `/implement` (with `/tdd` at the agreed seam), `verify-bahamberim`, `/code-review`, `/retro` when something went wrong; one ticket is one `/implement` session, no implementer subagents. The pstack skills are manual-only (`.agents/skills/PSTACK.md`). Roadmap and exit gates: the pinned issue "Roadmap and working agreement".
