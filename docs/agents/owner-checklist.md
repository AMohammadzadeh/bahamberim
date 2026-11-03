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
- a GlitchTip staging project (`SENTRY_DSN` in `.env.staging`, once #53 lands) separate from the production project;
- SMTP: the Netafraz noreply credentials if you want real mail; otherwise leave `MAIL_MODE=mock`.

Agents read that file; they do not have the console logins to create the keys themselves.

## Once: the same keys as GitHub Actions secrets

The `staging-smoke` CI job (docs/staging.md) runs the stack on PRs that touch an integration file or a risky path and fails
naming any secret it lacks. Add these under Settings > Secrets and variables > Actions, with the staging
values, never the production ones: `STAGING_NESHAN_API_KEY`, `STAGING_NESHAN_SEARCH_API_KEY`,
`STAGING_NESHAN_MAP_KEY`, `STAGING_SENTRY_DSN`, `STAGING_PLAUSIBLE_HOST` (once #54 lands). Then add
`staging-smoke` to the required status checks on `main` and to `REQUIRED_CHECKS` in `scripts/board.mjs`.

## Daily: one command, one word

```bash
node scripts/board.mjs --owner
```

It prints only what waits on you, each item as: what is stuck, what to do (the click or command), and the
recommended answer. Four kinds of item exist: a `go` on a PR (comment the word `go` after reading its
"Risks / blast radius"), a question on a PR or issue (answer in a comment, remove `needs-info`), a PR an agent
marked superseded but was not allowed to close (`gh pr close <n>`; the section below removes this kind), and
the `paused` switch.
Below them it lists the `ready-for-human` issues, oldest first. Then type `/next` in either agent. That is
the whole routine; anything else an agent asks of you is a loop bug, and the agent should have filed it.

Bookmarks for the same two lists: https://github.com/AMohammadzadeh/bahamberim/pulls?q=is:open+label:needs-go and
https://github.com/AMohammadzadeh/bahamberim/issues?q=is:open+label:ready-for-human

The agents' board: `node scripts/board.mjs --me claude` (or `codex`). Its last two lines say what the next tick
will do and what waits on you. To work one PR by name: `/fix-pr <n>`, `/review-pr <n>`, `/merge-pass`,
`/pull-ticket`. To stop both agents: `gh issue edit 44 --add-label paused`; remove it to resume.

## Once: let the agents finish their own steps

Two permissions decide whether the agents can close the loop or must hand you the last click:

- **Closing.** Claude Code's auto mode refuses `gh pr close` and `gh issue close`. Allow them in
  `.claude/settings.json` (`permissions.allow`: `Bash(gh pr close:*)`, `Bash(gh issue close:*)`), and the
  equivalent in Codex's approval settings. Until then, superseded PRs and finished issues wait for you.
- **Workflow files.** `gh pr update-branch` and `git push` are refused for a PR touching `.github/workflows/`
  when the token lacks the `workflow` scope. Run `gh auth refresh -s workflow` once in each agent's environment.
  Until then every Dependabot bump of a GitHub Action needs your "Update branch".

Turn on GitHub notifications for **Participating** (Settings > Notifications) so assignments and `needs-go`
comments reach your inbox; watching the whole repo is too noisy with two agents.
