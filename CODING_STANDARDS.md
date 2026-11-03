# Coding standards

Read during review (`/code-review`, `review-pr`), not during implementation. Each rule below is a judgement call a reviewer has had to make by hand on this repo; mechanical rules live in ESLint, TypeScript, the tests and the pre-push hook, and are not repeated here.

## Sources that bind every review

| Area | Source |
| --- | --- |
| UI: tokens, components, screen priorities, never-list | `DESIGN.md`; colours come only from the role tokens in `src/app/globals.css` |
| Persian user-facing copy | `docs/ux-writing.md` |
| TypeScript shape: types, boundaries, deep modules | `.agents/skills/typescript-best-practices/SKILL.md`, `.agents/skills/principle-*/SKILL.md` |
| Vocabulary and recorded decisions | `GLOSSARY.md`, `docs/adr/` |
| Risky paths and what they require | `.agents/skills/merge-pass/SKILL.md` §2 |
| What counts as verified | `.agents/skills/verify-bahamberim/SKILL.md` |

## Rules reviewers apply

1. **A claim of verification names a command and its result.** "How verified" in a PR body lists commands actually run with their real output (counts, pass/fail). "Should work", "CI will tell", or a mock-mode run described as a real-service run is a blocking finding. "Not verified against the real service" is allowed only with a linked open `ready-for-human` issue that carries that criterion.
2. **`docs/liara-deployment.md` holds live-state facts only.** Release number, domain, variables set, dates. Narrative, instructions and history go in the skill, the ADR or the PR; a paragraph that tells a story there is a finding.
3. **A test in `src/lib/core/**` asserts behaviour, not shape.** A test that checks a count, a type, or that a function "was called" without asserting what the user-visible outcome was is too weak for core. Name the behaviour in the test title.
4. **Infrastructure failures stay invisible to users.** A mail cap, a push failure, a logging or analytics outage degrades silently for the person using the app and is reported to the operator (GlitchTip, logs). A user-facing error message for an infrastructure limit is a finding.
5. **Copy is product truth.** Persian strings follow `docs/ux-writing.md`; a string that promises something the code does not do ("we will remind you" with no reminder path) is a finding, as is helper text that restates the screen.
6. **Boundaries validate, the inside trusts.** Input is checked once at the edge (server action, route, form) with the shape the domain needs; the same check repeated deeper in is a finding, and so is an unchecked value crossing the edge.
7. **Single source for a fact.** A path list, an env var name, a limit or a label name appears in one place and is referenced from the others. When a PR adds a second copy of something that exists (the risky-path table, the required-check names, a vocabulary term), the finding names the existing copy.
8. **The state table names the state.** A loop skill or doc change that introduces a PR label combination not covered by the table in `docs/agents/issue-tracker.md` updates the table and `scripts/board.mjs` in the same PR.

## Smell baseline

On top of the rules above, the Standards axis of `/code-review` applies its fixed Fowler smell baseline (long function, duplicated code, feature envy, primitive obsession, shotgun surgery, speculative generality). Those need no repeating here.
