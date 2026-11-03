<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## UX writing

When writing or reviewing Persian user-facing copy, follow [docs/ux-writing.md](docs/ux-writing.md) for voice, vocabulary, state-specific patterns, and product-truth checks.

## Deployment

Before preparing, reviewing, deploying, or rolling back a release, or changing production configuration, read [.agents/skills/liara-deploy/SKILL.md](.agents/skills/liara-deploy/SKILL.md). It covers Liara deployment, preflight checks, shared-checkout coordination, database backups, HTTPS, and OTP verification. The dated live-state record is [docs/liara-deployment.md](docs/liara-deployment.md).

## Agent skills

### Issue tracker

Work is tracked as GitHub issues on `AMohammadzadeh/bahamberim` (use `gh`). See `docs/agents/issue-tracker.md`.

### Triage labels

The five default triage labels (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`) plus `agent:*`, `area:*`, `defect` and `phase:*`. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: `GLOSSARY.md` at the root and ADRs in `docs/adr/`. See `docs/agents/domain.md`.

## Working agreement (Claude Code and Codex)

Two agents share this repo and cannot see each other's sessions. The rules that keep them from colliding:

1. **Issue first, pulled not pushed.** No code change without an open GitHub issue. Pick your own next ticket from the board (`node scripts/board.mjs --me claude|codex`, rules in `docs/agents/issue-tracker.md`). Claim it (assignee + "Taking this" comment) before starting. At most two in progress.
2. **Never edit `main`.** One git worktree and one branch per issue: `claude/<n>-<slug>` or `codex/<n>-<slug>`. The checkout at the repo root stays on `main`.
3. **PR with `Closes #<n>`,** filled from `.github/pull_request_template.md`. CI (`.github/workflows/ci.yml`) must pass.
4. **Review by risk; the merge pass merges.** The owner drives both with `/next` (`.agents/skills/next/SKILL.md`): one tick reads the board and runs one step skill, `fix-pr`, `review-pr`, `merge-pass` or `pull-ticket` (each also runs on its own with a PR number). The PR-state table in `docs/agents/issue-tracker.md` says who owns a PR at any moment; a state it does not name becomes an `area:loop` issue. Approval is the `approved-by:<agent>` label, not a GitHub review (one shared account). Every PR: the implementer runs `/code-review` on its own branch before opening it, with `CODING_STANDARDS.md` as the standards source, and CI is green. Cross-model review by the other agent is required only for changes to auth, mail, migrations, `src/lib/core`, or anything deploy-related; use `interrogate` and `blast-radius` there when the diff worries you. Review loop per `docs/agents/issue-tracker.md`: the reviewer re-checks fixes after every round and approves when nothing new blocks; the owner is asked only when a thread stays disputed after two answers or a later round finds a new blocking defect. Only a `go`, a question and the `paused` label may stop at the owner, and each is written as what is stuck, what to do, and the recommended answer (`node scripts/board.mjs --owner`). Merging is done by the `merge-pass` skill (`.agents/skills/merge-pass/SKILL.md`), run by either agent when the owner asks; it merges by checklist and labels what it cannot merge. Nobody runs `gh pr merge` outside that skill.
5. **Prove it before claiming it.** Run the `verify-bahamberim` skill (`.agents/skills/verify-bahamberim/SKILL.md`) and paste the commands and results in the PR. "Should work" is not a result.
6. **Deploy from `main` only,** by Codex, per `.agents/skills/liara-deploy/SKILL.md`. A deploy is an operation, not a change: it needs no issue and no PR, and is recorded as a GitHub release `deploy-v<liara release number>` tagged on the deployed commit. `docs/liara-deployment.md` holds live-state facts only and is edited inside the feature PR that changes them. Schema migrations, anything touching auth or the mail budget, production configuration (`liara.json`, `Caddyfile`, `deploy.env.example`, `docs/liara-deployment.md`) and a new external service wait for an explicit go from the owner, given on the PR before it merges. Deploy tooling (`Dockerfile`, compose files, `src/proxy.ts`, `.github/workflows/`) needs the cross-review but no go.
7. **Decisions go in `docs/adr/`,** vocabulary in `GLOSSARY.md` (via `/domain-modeling`). Chat is not a record.
8. **Hand over in the issue,** not in a file: what is done, what is left, branch name, then swap the `agent:*` label.

A change that talks to an external service (new dependency, env var or hostname) is tested on the Docker staging stack first: `docs/staging.md`.

Shared skills live in `.agents/skills/`. Codex reads that folder directly; Claude Code reads `.claude/skills/`, so on each machine create a junction once (`cmd /c mklink /J .claude\skills .agents\skills` on Windows, `ln -s ../.agents/skills .claude/skills` elsewhere); it is git-ignored. The pstack skills there are manual-only (`/interrogate`, `/blast-radius`, ...); `.agents/skills/PSTACK.md` lists them. Pipeline for a ticket: `/implement` (with `/tdd` at the agreed seam), `verify-bahamberim`, `/code-review`, `/retro` when something went wrong. One ticket is one `/implement` session in a single loop: do not spawn implementer subagents for it. `/implement-spec` is the multi-ticket orchestrator and is used only when the owner hands over a spec. Roadmap and exit gates: the pinned issue "Roadmap and working agreement".
