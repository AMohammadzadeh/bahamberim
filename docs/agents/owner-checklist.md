# Owner checklist

Things only the owner can do. Everything else is an agent's job and reachable with `/next`.

## Once: a second GitHub account so reviews are real

Today both agents push as `AMohammadzadeh`, so GitHub refuses approvals and the merge pass reads
`approved-by:*` labels instead. To switch to real reviews:

1. Create a machine user (a normal GitHub account, for example `bahamberim-codex`) with a mailbox you control.
2. Invite it as a collaborator on `AMohammadzadeh/bahamberim` with **Write** access; accept from that account.
3. From that account create a fine-grained personal access token scoped to this one repository, with
   repository permissions Contents: read and write, Pull requests: read and write, Issues: read and write,
   Metadata: read, and Workflows: read and write only if Codex may edit `.github/workflows`. Set an expiry
   and note the renewal date here.
4. Set `GH_TOKEN=<that token>` in the environment Codex is launched with (not in the repo, not in a `.env`).
   Check from a Codex session with `gh api user --jq .login`: it must print the machine user's login.
5. Add the machine user to `.github/CODEOWNERS` next to `@AMohammadzadeh`, then in branch protection for
   `main` enable **Require a pull request before merging**, **Require approvals: 1** and **Require review
   from Code Owners**. Keep **Require status checks** (`checks`, `e2e`).
6. Tell either agent: "switch merge-pass to machine-user mode" (the paragraph under checklist line 5 in
   `.agents/skills/merge-pass/SKILL.md`). It swaps labels for `reviewDecision` and retires the
   `approved-by:*` labels.

## Once per machine: staging keys

Create `.env.staging` from `.env.staging.example` (docs/staging.md) with test credentials, never the
production ones:

- a second Neshan key pair (service key and web key) from the Neshan console;
- a Plausible staging site (`PLAUSIBLE_HOST`, once #54 lands) separate from the production site;
- a GlitchTip staging project (`NEXT_PUBLIC_SENTRY_DSN`, once #53 lands) separate from the production project;
- SMTP: the Netafraz noreply credentials if you want real mail; otherwise leave `MAIL_MODE=mock`.

Agents read that file; they do not have the console logins to create the keys themselves.

## Unattended: one loop per agent

- Claude Code, in a window you leave open: `/loop 30m /next queue`. It fixes, reviews and merges until something needs you, then prints `WAITING_ON_OWNER` and the loop can be stopped.
- Codex: start a fresh `codex exec` per tick from a scheduled task or a small loop you write yourself, with the prompt "Use the next skill in .agents/skills/next/SKILL.md with role queue". Stop the loop when the output's `status:` line is `WAITING_ON_OWNER` or `PAUSED`.
- Pause everything: `gh issue edit 44 --add-label paused`. Resume: `--remove-label paused`.
- Each loop tick costs a few `gh` calls when idle. A tick that does work costs one review or one fix. Watch `gh pr list` for a few days before adding `implement` to a loop.

## Daily: two bookmarks, one word

- Issues waiting for you: https://github.com/AMohammadzadeh/bahamberim/issues?q=is:open+assignee:@me
- PRs waiting for a `go`: https://github.com/AMohammadzadeh/bahamberim/pulls?q=is:open+label:needs-go

On a `needs-go` PR, read "Risks / blast radius" and the agent's comment naming what the PR introduces, then
comment `go`. On a `needs-info` issue, answer in a comment and remove the label. Then type `/next` in either
agent. That is the whole routine.

Turn on GitHub notifications for **Participating** (Settings > Notifications) so assignments and `needs-go`
comments reach your inbox; watching the whole repo is too noisy with two agents.
